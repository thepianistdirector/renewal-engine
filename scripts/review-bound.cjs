'use strict';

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
    check(created_at === updated_at);
    const match = raw.match(/^<!-- review-bound v([12]) -->\n```json\n([\s\S]+)\n```$/);
    check(match && Number.isSafeInteger(id) && id > 0);
    const record = JSON.parse(match[2]);
    check(record && !Array.isArray(record) && typeof record === 'object');
    const kind = match[1] === '1' ? 'verdict' : record.kind;
    check(['build', 'round', 'verdict'].includes(kind));
    entries.push({ id, kind, record });
  }
  return entries;
}

// A PR description can veto an inconsistent attribution. It cannot establish one.
function consistent(body, build) {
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

async function evaluate({ entries, pr, repo, base, mergeBase }) {
  const builds = entries.filter(x => x.kind === 'build' && x.record.head_sha === pr.head.sha &&
    x.record.base_sha === base && x.record.target_sha === pr.base.sha);
  check(builds.length === 1);
  const { record: build, id } = builds[0];
  check(build.repo === repo && build.pr === pr.number);
  panel(build);
  consistent(pr.body, build);
  const receipt = digest([build, ...await history(build, id, entries, mergeBase)]);
  const approved = new Set();
  for (const entry of entries) {
    const r = entry.record;
    if (entry.kind !== 'verdict' || r.head_sha !== build.head_sha || r.base_sha !== base) continue;
    if (entry.id <= id || r.round !== build.round) continue;
    const reviewer = build.reviewers.find(x => x.model === r.reviewer_model);
    check(reviewer && r.author_model === build.author_model);
    if (Object.hasOwn(r, 'author_effort')) check(r.author_effort === build.author_effort);
    if (Object.hasOwn(r, 'target_sha')) check(r.target_sha === build.target_sha);
    const level = Object.hasOwn(r, 'effort') ? r.effort : r.reviewer_effort;
    check(level === reviewer.effort && (!Object.hasOwn(r, 'reviewer_effort') || r.reviewer_effort === level));
    if (build.route === 'BUILDER_FIXED' || Object.hasOwn(r, 'receipt_sha')) check(r.receipt_sha === receipt);
    check(r.verdict === 'APPROVE');
    approved.add(reviewer.model);
  }
  return { build, receipt, approved: approved.size };
}

function pulls(context) {
  const { issue, workflow_run: run } = context.payload;
  if (context.eventName === 'issue_comment' && issue?.pull_request) return [issue.number];
  if (context.eventName === 'workflow_run' && run?.event === 'pull_request' && run.name === 'CI') {
    return run.pull_requests.map(p => p.number);
  }
  return [];
}

async function run({ github, context, core }) {
  const { repos, issues, pulls: api } = github.rest;
  const scope = context.repo;
  const repo = scope.owner + '/' + scope.repo;
  const meta = context.payload.repository;
  check(meta.full_name === repo && meta.owner.login === scope.owner && Number.isSafeInteger(meta.owner.id));
  check(validSha(context.sha) && models[astra] === 'openai' && !Object.hasOwn(models, retired));
  const trusted = async () => (await repos.getBranch({ ...scope, branch: meta.default_branch })).data.commit.sha === context.sha;
  const mergeBase = async (a, b) => {
    check(validSha(a) && validSha(b));
    const { data } = await repos.compareCommitsWithBasehead({ ...scope, basehead: a + '...' + b, per_page: 1 });
    check(validSha(data.merge_base_commit.sha));
    return data.merge_base_commit.sha;
  };
  for (const n of pulls(context)) {
    check(Number.isSafeInteger(n) && n > 0);
    const get = async () => (await api.get({ ...scope, pull_number: n })).data;
    const read = async () => records(await github.paginate(issues.listComments, {
      ...scope, issue_number: n, per_page: 100,
    }), meta.owner);
    const pr = await get();
    if (pr.state !== 'open' || !await trusted()) continue;
    check(pr.number === n && pr.base.repo.full_name === repo && validSha(pr.head.sha) && validSha(pr.base.sha));
    let state = 'failure', description = 'Missing, invalid or stale owner evidence';
    try {
      const { data } = await repos.getContent({ ...scope, path, ref: pr.base.sha });
      // A stale target can only block. The default branch is the sole model authority.
      check(isDeepStrictEqual(JSON.parse(Buffer.from(data.content, 'base64').toString()), models));
      const base = await mergeBase(pr.base.sha, pr.head.sha);
      const entries = await read();
      const result = await evaluate({ entries, pr, repo, base, mergeBase });
      const latest = await get();
      check(latest.state === 'open' && latest.head.sha === pr.head.sha && latest.base.sha === pr.base.sha);
      consistent(latest.body, result.build);
      check(isDeepStrictEqual(entries, await read()) && await mergeBase(latest.base.sha, latest.head.sha) === base);
      state = result.approved === 2 ? 'success' : 'pending';
      description = (state === 'success' ? 'Two independent approvals ' : 'Awaiting independent approvals ') + result.receipt;
      core.info(description);
    } catch {
      core.info('Review evidence could not be verified');
    }
    if (await trusted()) await repos.createCommitStatus({ ...scope, sha: pr.head.sha, state, description,
      context: 'review-bound', target_url: 'https://github.com/' + repo + '/actions/runs/' + context.runId });
  }
}

module.exports = { run, panel, records, evaluate };
