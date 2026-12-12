'use strict';

const { archived, bodyHash } = require('./review-archive.cjs');
const { createHash } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const models = require('../.github/review-models.json');
const path = '.github/review-models.json';
const validSha = x => typeof x === 'string' && /^[a-f0-9]{40}$/.test(x);
const text = x => typeof x === 'string' && x.trim().length > 0;
const digest = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const strong = x => x === 'high' || x === 'xhigh';
const astra = 'gpt-6.3-astra';
const retired = 'gpt-6.2-astra';
const check = ok => { if (!ok) throw new Error('Missing, stale or invalid review evidence'); };

function family(model, effort, historical = false) {
  check(text(model) && strong(effort));
  if (historical && model === retired) return 'openai';
  check(Object.hasOwn(models, model) && !model.endsWith('-medium'));
  return models[model];
}

// Only GitHub's authenticated owner on this PR can supply records. Text is always data.
function records(comments, owner) {
  const entries = [];
  for (const { user, id, body, created_at, updated_at } of comments) {
    if (!user || user.login !== owner.login || user.id !== owner.id || user.type !== 'User') continue;
    const raw = (body || '').replace(/\r\n/g, '\n').trim();
    if (!raw.startsWith('<!-- review-bound ')) continue;
    check(text(created_at) && created_at === updated_at && id > (entries.at(-1)?.id ?? 0));
    const match = raw.match(/^<!-- review-bound v([12]) -->\n```json\n([\s\S]+)\n```$/);
    check(match && Number.isSafeInteger(id) && id > 0);
    const record = JSON.parse(match[2]);
    check(record && !Array.isArray(record) && typeof record === 'object');
    const kind = match[1] === '1' ? 'verdict' : record.kind;
    check(['build', 'round', 'verdict'].includes(kind));
    entries.push({ id, version: Number(match[1]), kind, record });
  }
  return entries;
}

// A PR description can veto an inconsistent attribution. It cannot establish one.
function consistent(body, build, historical = false) {
  check(build.pr_body_sha256 === bodyHash(body));
  if (historical) body = body.replace(/^Built-by-effort:/gm, 'Build-effort:');
  const lines = (body || '').split(/\r?\n/);
  function declared(prefix, pattern, value) {
    const matches = lines.filter(x => prefix.test(x));
    check(matches.length === 1 && matches[0].match(pattern)?.[1] === value);
  }
  declared(/^[ \t]*Built-by\b/i, /^Built-by:[ \t]*(\S+)[ \t]*$/, build.author_model);
  if (build.author_model === astra || lines.some(l => /^[ \t]*Build-effort\b/i.test(l))) {
    declared(/^[ \t]*Build-effort\b/i, /^Build-effort:[ \t]*(\S+)[ \t]*$/, build.author_effort);
  }
}

function panel(build) {
  const author = family(build.author_model, build.author_effort);
  check(Array.isArray(build.reviewers) && build.reviewers.length === 2);
  const families = build.reviewers.map(r => family(r.model, r.effort));
  check(new Set([author, ...families]).size === 3);
  check(Number.isInteger(build.round) && build.round >= 1 && build.round <= 3);
}

// Historical verdicts never vote. Bind each correction to the original owner record and
// the identical check run on the reviewed and corrected commits. Never execute its text.
async function history(build, id, entries, mergeBase) {
  if (build.route === 'REVIEW') {
    check(!build.round_ids && !build.fixes);
    return [];
  }
  check(build.route === 'BUILDER_FIXED' && build.round === 3);
  check(Array.isArray(build.round_ids) && build.round_ids.length === 3 && Array.isArray(build.fixes));
  const rounds = [];
  let count = 0;
  for (const rid of build.round_ids) {
    const item = entries.find(x => x.id === rid && x.kind === 'round');
    check(item && rid < id && rid > (build.round_ids[rounds.length - 1] ?? 0));
    const r = item.record;
    check(r.round === rounds.length + 1 && r.author_model === build.author_model);
    check(typeof r.evidence_id === 'string' && /^[a-f0-9]{16,64}$/.test(r.evidence_id));
    check(validSha(r.head_sha) && validSha(r.target_sha) && validSha(r.base_sha));
    check(await mergeBase(r.target_sha, r.head_sha) === r.base_sha);
    if (rounds.length) {
      const last = rounds.at(-1).head_sha;
      check(last === r.head_sha || await mergeBase(last, r.head_sha) === last);
    }
    const findings = new Set(), families = new Set();
    for (const [role, outcomes] of [['technical', ['APPROVE', 'CHANGES', 'NEEDS_EVIDENCE']],
      ['supplementary', ['CLEAR', 'FINDINGS', 'UNVERIFIED']]]) {
      const result = r[role];
      families.add(family(result.model, result.effort, true));
      check(outcomes.includes(result.verdict) && Array.isArray(result.findings));
      if (result.verdict !== outcomes[0]) check(result.findings.length > 0);
      for (const finding of result.findings) {
        check(text(finding));
        findings.add(finding);
      }
    }
    check(families.size === 2);
    for (const finding of findings) {
      const fixes = build.fixes.filter(x => x.round === r.round && x.finding === finding);
      check(fixes.length === 1 && text(fixes[0].correction));
      const { before, after } = fixes[0];
      check(before.sha === r.head_sha && after.sha === build.head_sha);
      check(text(before.command) && before.command === after.command);
      check(Number.isInteger(before.exit) && before.exit > 0 && after.exit === 0);
      check(text(before.output) && text(after.output) && before.output !== after.output);
      count++;
    }
    rounds.push(r);
  }
  const last = rounds.at(-1).head_sha;
  check(count > 0 && build.fixes.length === count && last !== build.head_sha);
  check(await mergeBase(last, build.head_sha) === last);
  return rounds;
}

async function evaluate({ entries, pr, repo, base, target, mergeBase }) {
  const builds = entries.filter(x => x.kind === 'build' && x.record.head_sha === pr.head.sha &&
    x.record.base_sha === base && x.record.target_sha === target &&
    x.record.pr_body_sha256 === bodyHash(pr.body));
  check(builds.length === 1);
  const { record: build, id } = builds[0];
  check(build.repo === repo && build.pr === pr.number);
  panel(build);
  consistent(pr.body, build);
  const receipt = digest([build, ...await history(build, id, entries, mergeBase)]);
  const approved = new Set();
  for (const entry of entries) {
    const r = entry.record;
    if (entry.id <= id) continue;
    check(entry.kind === 'verdict');
    check(validSha(r.head_sha));
    if (r.head_sha !== build.head_sha) continue;
    check(r.base_sha === base && r.round === build.round && r.pr_body_sha256 === build.pr_body_sha256);
    const reviewer = build.reviewers.find(x => x.model === r.reviewer_model);
    check(reviewer && r.author_model === build.author_model);
    check(r.author_effort === build.author_effort);
    if (Object.hasOwn(r, 'target_sha')) check(r.target_sha === build.target_sha);
    const level = Object.hasOwn(r, 'effort') ? r.effort : r.reviewer_effort;
    check(level === reviewer.effort && (!Object.hasOwn(r, 'reviewer_effort') || r.reviewer_effort === level));
    if (build.route === 'BUILDER_FIXED' || Object.hasOwn(r, 'receipt_sha')) check(r.receipt_sha === receipt);
    check(r.verdict === 'APPROVE' && (r.findings === undefined || (Array.isArray(r.findings) && !r.findings.length)));
    approved.add(reviewer.model);
  }
  return { build, receipt, approved: approved.size, confirmed: approved };
}

// Only a veto is durable. Neither a previous success nor a status producer
// can supply a vote. A removed owner record requires a new head.
function erased(context, owner) {
  if (context.eventName !== 'issue_comment') return false;
  const { action, comment, changes } = context.payload;
  if (comment?.user?.id !== owner.id || comment.user.login !== owner.login || comment.user.type !== 'User') return false;
  if (action !== 'edited' && action !== 'deleted') return false;
  const old = action === 'deleted' ? comment.body : changes?.body?.from;
  return typeof old !== 'string' || old.trimStart().startsWith('<!-- review-bound ');
}

async function run({ github, context, core, readCI }) {
  const { repos, issues, pulls } = github.rest;
  const scope = context.repo;
  const repo = scope.owner + '/' + scope.repo;
  const { repository: meta, workflow_run: trigger, issue } = context.payload;
  check(meta.full_name === repo && meta.owner.login === scope.owner && Number.isSafeInteger(meta.owner.id));
  check(validSha(context.sha) && models[astra] === 'openai' && models['claude-opus-5-5'] === 'anthropic' &&
    !Object.hasOwn(models, retired));
  const branch = async name => (await repos.getBranch({ ...scope, branch: name })).data.commit.sha;
  const trusted = async () => await branch(meta.default_branch) === context.sha;
  const matches = async head => (await github.paginate(pulls.list, { ...scope, state: 'open', per_page: 100 }))
    .filter(p => p.head.sha === head);
  const mergeBase = async (a, b) => {
    check(validSha(a) && validSha(b));
    const { data } = await repos.compareCommitsWithBasehead({ ...scope, basehead: a + '...' + b, per_page: 1 });
    check(validSha(data.merge_base_commit.sha));
    return data.merge_base_commit.sha;
  };
  const refresh = context.eventName === 'workflow_run' && trigger?.name === 'Review metadata' &&
    trigger.event === 'push' && text(trigger.head_branch) && validSha(trigger.head_sha);
  const upstream = context.eventName === 'workflow_run' && trigger?.event === 'pull_request' &&
    trigger.name === 'Review metadata' && text(trigger.head_branch) && validSha(trigger.head_sha);
  let numbers;
  if (refresh || upstream) {
    // A push notification carries no authority. Resolve every affected PR again.
    const open = await github.paginate(pulls.list, { ...scope, state: 'open', per_page: 100 });
    numbers = open.filter(p => (refresh && trigger.head_branch === meta.default_branch) ||
      (upstream && p.head.sha === trigger.head_sha) || p.base.ref === trigger.head_branch).map(p => p.number);
  } else if (context.eventName === 'issue_comment' && issue?.pull_request) numbers = [issue.number];
  else if (context.eventName === 'workflow_run' && trigger?.event === 'pull_request' &&
    ['CI', 'Review metadata'].includes(trigger.name) && validSha(trigger.head_sha)) {
    numbers = (await matches(trigger.head_sha)).map(p => p.number);
  } else return;

  let failed = false;
  for (const number of numbers) {
    try { await decide(number); } catch { failed = true; }
  }
  if (failed) throw new Error('Could not refresh every review status');

  async function decide(n) {
    check(Number.isSafeInteger(n) && n > 0);
    const get = async () => (await pulls.get({ ...scope, pull_number: n })).data;
    const read = async () => records(await github.paginate(issues.listComments, {
      ...scope, issue_number: n, per_page: 100,
    }), meta.owner);
    const pr = await get();
    if (pr.state !== 'open' || pr.merged) return;
    const head = pr.head.sha;
    if (!refresh && context.eventName === 'workflow_run' && head !== trigger.head_sha &&
        !(upstream && pr.base.ref === trigger.head_branch)) return;
    check(pr.number === n && validSha(head) && pr.base.repo.full_name === repo);
    const lost = 'Withdrawn or removed evidence on PR #' + n + '. New head required';
    const report = (state, description) => repos.createCommitStatus({ ...scope, sha: head, state, description,
      context: 'review-bound', target_url: 'https://github.com/' + repo + '/actions/runs/' + context.runId });
    if (erased(context, meta.owner)) return report('failure', lost);
    let state = 'failure', description = 'Missing, invalid or stale owner evidence';
    try {
      check(await trusted());
      const target = await branch(pr.base.ref);
      check(validSha(target) && Number.isSafeInteger(pr.user.id));
      // An inconsistent target can veto a decision. It never supplies model authority.
      const { data } = await repos.getContent({ ...scope, path, ref: target });
      check(isDeepStrictEqual(JSON.parse(Buffer.from(data.content, 'base64').toString()), models));
      const base = await mergeBase(target, head);
      const entries = await read();
      if (entries.some(({ record }) => record.head_sha === head &&
        ['REVOKED', 'WITHDRAWN'].includes(record.verdict))) return report('failure', lost);
      const binding = { entries, pr, repo, base, target, mergeBase };
      const isGroup = entries.some(({ record: r }) =>
        r.kind === 'grouped_review' || r.kind === 'builder_correction' || r.mode === 'neon-quota-outage');
      let next = 'success', message;
      if (isGroup) {
        const last = entries.at(-1).record;
        // Accept the reference effort field on archived declarations only. Both spellings
        // together are ambiguous and fail the same single-line check as ordinary builds.
        consistent(pr.body, last, true);
        message = await archived({ ...binding, owner: meta.owner, readCI,
          getCommit: async ref => (await repos.getCommit({ ...scope, ref })).data });
      } else {
        const result = await evaluate(binding);
        next = result.approved === 2 ? 'success' : 'pending';
        message = (next === 'success' ? 'Two independent approvals ' : 'Awaiting independent approvals ') + result.receipt;
      }
      const open = await matches(head);
      check(open.length === 1 && open[0].number === n);
      check(isDeepStrictEqual(entries, await read()) && await branch(pr.base.ref) === target &&
        await mergeBase(target, head) === base);
      // Read all pages, including vetoes predating the latest status.
      const prior = await github.paginate(repos.listCommitStatusesForRef, { ...scope, ref: head, per_page: 100 });
      check(Array.isArray(prior) && !prior.some(s => s.context === 'review-bound' &&
        s.state === 'failure' && s.description === lost && s.creator?.login === 'github-actions[bot]'));
      const latest = await get();
      check(latest.state === 'open' && !latest.merged && latest.head.sha === head &&
        latest.user.id === pr.user.id && latest.body === pr.body && latest.base.ref === pr.base.ref &&
        latest.base.repo.full_name === repo && latest.head.repo?.full_name === pr.head.repo?.full_name);
      check(await branch(pr.base.ref) === target && await trusted());
      state = next;
      description = message;
      core.info(description);
    } catch {
      core.info('Review evidence could not be verified');
    }
    await report(state, description);
  }
}

module.exports = { run, panel, records, evaluate };
