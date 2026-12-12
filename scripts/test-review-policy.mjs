// Synthetic GitHub events only. No network requests, credentials or live verdicts.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const policy = JSON.parse(read('.github/review-models.json'));
const workflow = read('.github/workflows/review-bound.yml');
const repo = 'thepianistdirector/renewal-engine';
const [owner, name] = repo.split('/');
const sha = c => c.repeat(40);
const head = sha('a'), base = sha('b'), target = sha('c'), tip = sha('d');
const astra = 'gpt-6.3-astra', retired = 'gpt-6.2-astra', opus = 'claude-opus-5-5', neon = 'gemini-4-neon';
const person = model => ({ model, effort: 'high' });
const ownerUser = { login: owner, id: 12, type: 'User' };
const marker = (r, version) => '<!-- review-bound v' + version + ' -->\n```json\n' + JSON.stringify(r) + '\n```';
const hash = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const url = 'https://github.com/' + repo + '/actions/runs/14';

const archive = JSON.parse(read('.github/grouped-reviews.json'));
const bodyHash = pr => createHash('sha256').update(pr.body.trim()).digest('hex');
const stamp = '2026-01-01T00:00:00Z';

function fixture(author = astra, final = false) {
  const reviewers = [author === astra ? opus : astra, neon];
  const build = { kind: 'build', repo, pr: 75, route: final ? 'BUILDER_FIXED' : 'REVIEW',
    author_model: author, author_effort: 'high', reviewers: reviewers.map(person),
    head_sha: head, base_sha: base, target_sha: target, round: final ? 3 : 1 };
  const pr = { number: 75, state: 'open', user: { ...ownerUser }, head: { sha: head, repo: { full_name: repo } }, base: { ref: 'stack', sha: target, repo: { full_name: repo } },
    body: 'Built-by: ' + author + '\nBuild-effort: high' };
  build.pr_body_sha256 = bodyHash(pr);
  const rounds = [];
  if (final) {
    build.round_ids = [1, 2, 3];
    build.fixes = [];
    for (const n of build.round_ids) {
      const before = sha(String(n));
      rounds.push({ kind: 'round', author_model: author, round: n, head_sha: before, base_sha: base,
        target_sha: target, evidence_id: String(n).repeat(16),
        technical: { ...person(opus), verdict: n === 1 ? 'CHANGES' : 'NEEDS_EVIDENCE', findings: ['Missing case ' + n] },
        supplementary: { ...person(astra), verdict: 'CLEAR', findings: [] } });
      const check = { command: 'node --test case' + n, sha: before, exit: 1, output: 'one regression' };
      build.fixes.push({ round: n, finding: 'Missing case ' + n, correction: 'Restore case ' + n,
        before: check, after: { ...check, sha: head, exit: 0, output: 'all pass' } });
    }
  }
  const receipt = () => hash([build, ...rounds]);
  const votes = reviewers.map(model => ({ kind: 'verdict', pr_body_sha256: bodyHash(pr), author_effort: 'high', reviewer_model: model, author_model: author,
    head_sha: head, base_sha: base, round: build.round, effort: 'high', verdict: 'APPROVE',
    ...(final ? { receipt_sha: receipt() } : {}) }));
  const context = { eventName: 'issue_comment', repo: { owner, repo: name }, sha: tip, runId: 14,
    payload: { issue: { number: 75, pull_request: {} }, repository: {
      full_name: repo, owner: ownerUser, permissions: { push: true }, default_branch: 'main' } } };
  const f = { context, pr, build, rounds, receipt, votes, targetPolicy: policy, tip, target, statuses: [], base };
  f.comments = () => [...rounds, build, ...votes].map((r, i) => ({
    created_at: stamp, updated_at: stamp, id: i + 1, user: { ...ownerUser }, body: marker(r, !final && votes.includes(r) ? 1 : 2) }));
  const data = data => ({ data });
  const github = { paginate: async (_, args) => {
    if (args.ref) {
      if (f.historyUnavailable) throw new Error('No status history');
      return f.statuses.map(s => ({ ...s, creator: { login: 'github-actions[bot]' } }));
    }
    if (args.state === 'open') return f.open || [pr];
    assert.equal(args.issue_number, pr.number);
    return f.comments();
  }, rest: {
    issues: { listComments() {} },
    pulls: { list() {}, get: async () => data(structuredClone(pr)) },
    repos: {
      listCommitStatusesForRef() {},
      getBranch: async ({ branch }) => data({ commit: { sha: branch === 'main' ? f.tip : f.target } }),
      getCommit: async () => data(f.commit),
      getContent: async ({ ref, path }) => {
        assert.equal(ref, f.target);
        assert.equal(path, '.github/review-models.json');
        return data({ content: Buffer.from(JSON.stringify(f.targetPolicy)).toString('base64') });
      },
      compareCommitsWithBasehead: async ({ basehead }) => {
        const [a] = basehead.split('...');
        return data({ merge_base_commit: { sha: a === f.target ? f.base : f.diverged ? sha('e') : a } });
      },
      createCommitStatus: async status => f.statuses.push(status),
    },
  } };
  f.run = async () => {
    const { run } = await import('./review-bound.cjs');
    const startingHead = pr.head.sha;
    await run({ context, github, readCI: key => f.ci?.[key], core: { info() {} } });
    const status = f.statuses.at(-1);
    if (status) {
      assert.equal(status.sha, startingHead);
      assert.equal(status.context, 'review-bound');
    }
    return status?.state;
  };
  return f;
}

test('trusted default events load only pinned policy code and keep the ordinary checks separate', () => {
  assert.doesNotMatch(workflow, /pull_request_target|workflow_dispatch|event\.comment\.body|secrets\.|npm install/);
  assert.match(workflow, /issue_comment:/);
  assert.match(workflow, /ref: \$\{\{ github.sha \}\}/);
  assert.match(workflow, /persist-credentials: false/);
  assert.match(workflow, /require\(['"].\/scripts\/review-bound.cjs['"]\)/);
  assert.equal(policy[astra], 'openai');
  assert.equal(Object.hasOwn(policy, retired), false);
});

test('two independent families on the exact head and merge base, with v1 effort compatibility', async () => {
  for (const author of [astra, opus]) {
    const f = fixture(author);
    if (author === opus) {
      f.build.reviewers[0].effort = 'xhigh';
      delete f.votes[0].effort;
      f.votes[0].reviewer_effort = 'xhigh';
    }
    assert.equal(await f.run(), 'success');
  }
  const f = fixture();
  f.pr.body = 'Title\r\nBuilt-by: ' + astra + '\r\nBuild-effort: xhigh\r\n';
  f.build.author_effort = 'xhigh';
  f.build.pr_body_sha256 = bodyHash(f.pr);
  for (const v of f.votes) Object.assign(v, { author_effort: 'xhigh', pr_body_sha256: bodyHash(f.pr) });
  assert.equal(await f.run(), 'success');
});

test('missing, stale, unsupported, self-approved and revoked records cannot grant status', async () => {
  for (const mutate of [
    f => f.comments = () => [], f => f.votes.pop(), f => f.votes[0].head_sha = tip,
    f => f.base = tip, f => f.build.base_sha = target, f => f.build.target_sha = base,
    f => f.votes[1].base_sha = target, f => f.votes[1].author_model = retired,
    f => f.votes[1].round = 1.5, f => f.votes[0].reviewer_model = astra,
    f => f.votes[0].reviewer_model = 'gemini-4-neon-high', f => f.build.reviewers[0] = person(astra),
    f => f.votes.push({ ...f.votes[0], verdict: 'CHANGES', effort: 'low' }),
    f => f.targetPolicy = { ...policy, [retired]: 'openai' },
    f => f.targetPolicy = { [neon]: 'google', [opus]: 'anthropic' },
    f => f.build.pr++, f => f.build.repo = 'unknown/project',
    f => { const c = f.comments(); c[0].user.id++; f.comments = () => c; },
    f => { const c = f.comments(); c[2].user.id++; f.comments = () => c; },
    f => { const c = f.comments(); c.push({ ...c[2], id: 5, body: marker({}, 1).replace('{}', '{') }); f.comments = () => c; },
    f => { const c = f.comments(); f.comments = () => { f.pr.head.sha = tip; return c; }; },
  ]) {
    const f = fixture();
    mutate(f);
    assert.notEqual(await f.run(), 'success', String(mutate));
  }
});

test('aliases, old identities and ambiguous author lines fail closed', async () => {
  for (const model of [retired, 'gpt-6', 'gpt-6.3', astra + '-high']) {
    const f = fixture();
    f.pr.body = f.pr.body.replace(astra, model);
    f.build.author_model = model;
    for (const v of f.votes) v.author_model = model;
    assert.notEqual(await f.run(), 'success');
    const g = fixture(opus);
    g.votes[0].reviewer_model = g.build.reviewers[0].model = model;
    assert.notEqual(await g.run(), 'success');
  }
  const valid = 'Built-by: ' + astra;
  for (const line of ['Built-by:\n' + astra, valid + ' extra', valid + '\n' + valid, valid + '\nBuilt-by: unknown',
    valid + '\nBuilt-by: ' + opus, 'Built-by:  \n' + valid, valid + '\nBuilt-by: two words', valid + '\n Built-by: ' + opus,
    valid + '\n  Build-effort: low', valid + '\nBuild-effort : medium', valid + '\nbuild-effort: unknown']) {
    const f = fixture();
    f.pr.body = line + '\nBuild-effort: high';
    assert.notEqual(await f.run(), 'success', line);
  }
});

test('missing, weak or contradictory effort cannot qualify', async () => {
  for (const effort of [undefined, null, '', 1, 'medium', 'low', 'unknown']) {
    const f = fixture();
    f.pr.body = 'Built-by: ' + astra + (effort ? '\nBuild-effort: ' + effort : '');
    f.build.author_effort = effort;
    assert.notEqual(await f.run(), 'success');
    const g = fixture(opus);
    g.votes[0].effort = effort;
    assert.notEqual(await g.run(), 'success');
    if (effort !== undefined) {
      g.votes[0].reviewer_effort = 'high';
      assert.notEqual(await g.run(), 'success');
    }
  }
  const f = fixture();
  f.votes[1].reviewer_effort = 'low';
  assert.notEqual(await f.run(), 'success');
});

test('BUILDER_FIXED preserves three real outcomes and still needs independent current confirmations', async () => {
  const valid = fixture(astra, true);
  assert.equal(await valid.run(), 'success');
  for (const mutate of [
    f => f.votes.pop(), f => f.rounds.pop(), f => f.build.round_ids[2] = 1, f => f.diverged = true,
    f => f.rounds[2].head_sha = head, f => f.rounds[2].technical.verdict = 'BUILDER_FIXED',
    f => f.rounds[0].technical.findings = [], f => f.rounds[0].supplementary.verdict = 'FINDINGS',
    f => f.build.fixes.pop(), f => f.build.fixes[0].correction = '', f => f.build.fixes[0].before.exit = 0,
    f => f.build.fixes[0].after.sha = tip, f => f.build.fixes[0].after.command = 'another check',
    f => f.build.fixes[0].after.output = '', f => f.build.fixes[0].after.exit = 1,
    f => f.votes[0].reviewer_model = astra, f => f.rounds[1].base_sha = target,
  ]) {
    const f = fixture(astra, true);
    mutate(f);
    for (const v of f.votes) v.receipt_sha = f.receipt();
    assert.notEqual(await f.run(), 'success', String(mutate));
  }
  const changed = fixture(astra, true);
  changed.build.fixes[0].correction = 'Edited after confirmation';
  assert.notEqual(await changed.run(), 'success');
});

test('an eligible CI event recomputes evidence, a manual run or ordinary issue does nothing', async () => {
  const f = fixture();
  delete f.context.payload.issue.pull_request;
  assert.equal(await f.run(), undefined);
  f.context.eventName = 'workflow_run';
  const source = { name: 'CI', head_sha: head, event: 'workflow_dispatch', pull_requests: [{ number: 75 }] };
  f.context.payload.workflow_run = source;
  assert.equal(await f.run(), undefined);
  source.event = 'pull_request';
  assert.equal(await f.run(), 'success');
  const g = fixture();
  g.tip = head;
  assert.equal(await g.run(), 'failure');
});

async function preflightFixture(final = false, kept = 0) {
  const { preflight } = await import('./review-preflight.cjs');
  const f = fixture(astra, final);
  f.votes.length = kept;
  assert.equal(await f.run(), 'pending');
  const status = { ...f.statuses[0], creator: { login: 'github-actions[bot]' } };
  const files = Object.fromEntries(['.github/workflows/review-bound.yml', '.github/review-models.json',
    '.github/workflows/review-metadata.yml', '.github/grouped-reviews.json', 'scripts/review-archive.cjs',
    'scripts/review-bound.cjs', 'scripts/review-preflight.cjs'].map(path =>
    ['contents/' + path + '?ref=' + tip, { content: Buffer.from(read(path)).toString('base64') }]));
  const routes = {
    ...files, user: ownerUser, 'branches/stack': { commit: { sha: target } }, '': f.context.payload.repository, 'branches/main': { commit: { sha: tip } },
    'pulls/75': f.pr, ['compare/' + target + '...' + head + '?per_page=1']: { merge_base_commit: { sha: base } },
    ['contents/.github/review-models.json?ref=' + target]: files['contents/.github/review-models.json?ref=' + tip],
    'issues/75/comments?per_page=100': f.comments(), ['commits/' + head + '/statuses?per_page=100']: [status],
    'actions/workflows/review-bound.yml': { id: 72, state: 'active', path: '.github/workflows/review-bound.yml' },
    'actions/runs/14': { workflow_id: 72, path: '.github/workflows/review-bound.yml', status: 'completed', event: 'issue_comment', head_sha: tip, conclusion: 'success', html_url: url },
  };
  for (const [i, r] of f.rounds.entries()) {
    const next = f.rounds[i + 1]?.head_sha ?? head;
    routes['compare/' + target + '...' + r.head_sha + '?per_page=1'] = { merge_base_commit: { sha: base } };
    routes['compare/' + r.head_sha + '...' + next + '?per_page=1'] = { merge_base_commit: { sha: r.head_sha } };
  }
  const args = ['75', astra + '@high', opus + '@high', neon + '@high'];
  const run = (patch = {}, tokens = args) => preflight(tokens, key => {
    const data = { ...routes, ...patch }[key];
    assert.ok(data, key);
    return data;
  });
  return { run, f, routes, status, args };
}

test('preflight requires deployed code, exact support and a proven receipt consumer for this PR', async () => {
  const { run, f, routes, status, args } = await preflightFixture();
  assert.equal(await run(), f.receipt());
  for (const patch of [
    { user: { id: 8 } }, { 'pulls/75': { ...f.pr, locked: true } },
    { 'branches/stack': { commit: { sha: tip } } },
    { 'branches/main': { commit: { sha: base } } },
    { 'actions/workflows/review-bound.yml': { ...routes['actions/workflows/review-bound.yml'], state: 'disabled' } },
    { 'actions/runs/14': { ...routes['actions/runs/14'], conclusion: 'startup_failure' } },
    { 'actions/runs/14': { ...routes['actions/runs/14'], head_sha: base } },
    { ['contents/scripts/review-bound.cjs?ref=' + tip]: { content: '' } },
    { 'issues/75/comments?per_page=100': [] },
    ...[[], [{ ...status, creator: ownerUser }], [{ ...status, description: 'pending' }]].map(values =>
      ({ ['commits/' + head + '/statuses?per_page=100']: values })),
  ]) await assert.rejects(run(patch));
  for (const model of ['gpt-6@high', retired + '@high', astra + '@medium', opus + '@high']) {
    await assert.rejects(run({}, ['75', model, ...args.slice(2)]));
  }
  await assert.rejects(run({}, ['75', astra + '@high', opus + '@high', opus + '@high']));
});

test('two stale-base votes with a plausible PR description cannot replace the owner receipt', async () => {
  const f = fixture();
  for (const vote of f.votes) vote.base_sha = tip;
  const comments = f.comments().slice(1);
  f.comments = () => comments;
  assert.equal(await f.run(), 'failure');
});

test('an edited record, conflicting metadata or a duplicated reviewer family blocks the receipt', async () => {
  for (const mutate of [
    f => { const c = f.comments(); c[0].created_at = 'before'; c[0].updated_at = 'later'; f.comments = () => c; },
    f => f.votes[0].author_effort = 'low', f => f.votes[0].target_sha = base,
    f => f.rounds[0].technical.model = 'gemini-4-neon-high',
  ]) {
    const f = fixture(astra, true);
    f.rounds[0].supplementary.model = neon;
    for (const v of f.votes) v.receipt_sha = f.receipt();
    mutate(f);
    for (const v of f.votes) v.receipt_sha = f.receipt();
    assert.notEqual(await f.run(), 'success', String(mutate));
  }
});

test('retired reviewer identities remain historical and contribute no current approvals', async () => {
  const f = fixture(astra, true);
  f.rounds[0].supplementary.model = retired;
  for (const v of f.votes) v.receipt_sha = f.receipt();
  assert.equal(await f.run(), 'success');
  f.votes.length = 0;
  assert.equal(await f.run(), 'pending');
});

test('ordinary approvals fail after an unrelated body edit, ambiguous head or later objection', async () => {
  for (const change of [
    f => f.pr.body += '\nEdited', f => f.open = [f.pr, f.pr], f => f.target = tip,
    f => delete f.build.pr_body_sha256, f => delete f.votes[0].pr_body_sha256,
    f => f.votes.push({ ...f.votes[0], round: 2, verdict: 'CHANGES' }),
    f => f.votes.push({}), f => f.votes.push({ head_sha: head, verdict: 'WITHDRAWN' }),
  ]) {
    const f = fixture();
    change(f);
    assert.notEqual(await f.run(), 'success', String(change));
  }
});

// Generate synthetic comments only in memory. None are authorizations or live receipts.
function campaign(n) {
  const f = fixture();
  const pinned = archive.pulls[n];
  const fixed = pinned.candidate !== pinned.reviewed;
  f.pr.number = f.context.payload.issue.number = n;
  f.pr.head.sha = pinned.candidate;
  f.base = pinned.base;
  f.pr.body = 'Synthetic\nBuilt-by: ' + astra + '\nBuilt-by-effort: high';
  const binding = { head_sha: pinned.candidate, base_sha: f.base, round: 3, author_model: astra,
    author_effort: 'high', pr_body_sha256: bodyHash(f.pr), evidence_sha256: pinned.digest };
  f.rows = [];
  const steps = [];
  for (const round of fixed ? [1, 2, 3] : [3]) {
    const h = ['ce9e31c881488d28c0596ee84aa603ccec447b06',
      'ae555c63deba88f58b8868c94d0f04d3b63bb192', pinned.reviewed][round - 1];
    const id = f.rows.length + 1;
    steps.push({ round, head_sha: h, base_sha: f.base, technical: id, supplementary: id + 1 });
    const common = { ...binding, head_sha: h, round, effort: 'high' };
    f.rows.push({ ...common, reviewer_model: opus, review_id: archive.sources[round].opus,
      verdict: round === 1 ? 'CHANGES' : 'APPROVE', findings: round === 1 ? ['a'] : [] },
    { ...common, reviewer_model: astra, review_id: archive.sources[round].astra,
      verdict: fixed ? 'FINDINGS' : 'CLEAR', findings: fixed ? ['b'] : [] });
  }
  f.last = { ...binding, mode: 'neon-quota-outage', repo, pull_number: n, target_sha: target,
    quota_evidence_sha256: archive.quotaEvidence, kind: 'grouped_review', verdict: 'RECORDED',
    technical: 1, supplementary: 2 };
  if (fixed) {
    delete f.last.technical;
    delete f.last.supplementary;
    Object.assign(f.last, { kind: 'builder_correction', verdict: 'BUILDER_FIXED', rounds: steps,
      reviewed_parent: pinned.reviewed, checks: 'synthetic tests', check_run_id: 17,
      fixes: ['a', 'b'].map(id => ({ id, finding: 'Missing assertion ' + id, test: 'test ' + id,
        correction: 'Restore ' + id, before: 'failed', after: 'passed', before_run_id: 16 })) });
    f.commit = { sha: pinned.candidate, parents: [{ sha: pinned.reviewed }] };
    f.job = { name: 'verify', head_sha: pinned.candidate, status: 'completed', conclusion: 'success', run_id: 17 };
    f.ciRun = { id: 17, event: 'pull_request', workflow_id: 3, path: '.github/workflows/ci.yml',
      head_sha: pinned.candidate, repository: { full_name: repo }, head_repository: { full_name: repo },
      status: 'completed', conclusion: 'success', pull_requests: [{ number: n, head: { sha: pinned.candidate } }] };
    f.ci = { 'workflows/ci.yml': { id: 3, path: f.ciRun.path }, 'runs/17': f.ciRun,
      'runs/17/jobs': { jobs: [f.job] } };
    const red = steps[0].head_sha;
    f.job.steps = f.last.fixes.map(fix => ({ name: 'Regression [' + fix.id + '] ' + fix.test,
      status: 'completed', conclusion: 'success', started_at: '2026-01-03T00:00:00Z' }));
    f.ci['runs/16'] = { ...f.ciRun, id: 16, head_sha: red, conclusion: 'failure',
      pull_requests: [{ number: n, head: { sha: red } }] };
    f.ci['runs/16/jobs'] = { jobs: [{ ...f.job, run_id: 16, head_sha: red, conclusion: 'failure',
      steps: f.job.steps.map(step => ({ ...step, conclusion: 'failure', completed_at: '2026-01-02T00:00:00Z' })) }] };
  }
  f.rows.push(f.last);
  f.comments = () => f.rows.map((r, i) => ({ id: i + 1, body: marker(r, 1), user: ownerUser,
    created_at: stamp, updated_at: stamp }));
  return f;
}

test('only the two pinned direct pairs and a fully evidenced correction can qualify', async () => {
  for (const n of [66, 68, 63]) {
    const f = campaign(n);
    assert.equal(await f.run(), 'success', String(n));
    assert.equal(f.statuses.length, 1);
  }
});

test('fail closed on a wrong identity, digest, author, edited comment or stale binding', async () => {
  for (const change of [
    f => f.rows.shift(), f => f.rows.pop(), f => f.pr.user.id++, f => f.pr.body += '\nunrelated',
    f => f.pr.body = f.pr.body.replace(astra, 'gpt-6'), f => f.pr.head.sha = head,
    f => f.pr.head.repo.full_name = 'other/repo', f => f.last.repo = 'other/repo',
    f => f.last.pull_number = 75, f => f.last.target_sha = base, f => f.last.base_sha = tip,
    f => f.last.author_effort = 'medium', f => f.last.mode = 'general', f => delete f.last.quota_evidence_sha256,
    f => f.last.evidence_sha256 = '1'.repeat(64), f => f.rows[0].review_id = f.rows[1].review_id,
    f => f.rows[0].reviewer_model = astra, f => f.rows[0].verdict = 'CHANGES',
    f => f.rows[1].effort = 'medium', f => f.rows[1].reviewer_effort = 'medium',
    f => f.rows[1].verdict = 'APPROVE', f => f.rows[1].findings = ['unknown'],
    f => f.rows[1].verdict = 'UNVERIFIED', f => f.rows[1].reviewer_model = retired,
    f => f.rows[0].pr_body_sha256 = 'bad', f => f.rows.push({ verdict: 'REVOKED' }),
    f => { const c = f.comments(); c[0].user = { ...ownerUser, id: 111 }; f.comments = () => c; },
    f => { const c = f.comments(); c[1].updated_at = 'later'; f.comments = () => c; },
    f => { const c = f.comments(); c[0].body = marker({}, 1).replace('{}', '{'); f.comments = () => c; },
    f => { const c = f.comments(); delete c[0].created_at; f.comments = () => c; },
    f => { f.pr.number = f.context.payload.issue.number = f.last.pull_number = 75; },
  ]) {
    const f = campaign(66);
    change(f);
    assert.equal(await f.run(), 'failure', String(change));
  }
});

test('a correction needs the actual parent, exact PR CI and every finding and round', async () => {
  for (const change of [
    f => { f.rows[2].verdict = 'CHANGES'; f.rows[2].findings = ['a']; },
    f => { f.rows[0].head_sha = f.rows[1].head_sha = f.last.rounds[0].head_sha = sha('4'); },
    f => f.last.rounds.shift(), f => f.rows[0].review_id = f.rows[3].review_id,
    f => f.rows[2].verdict = 'UNVERIFIED', f => f.rows[1].findings.push('missing'),
    f => f.rows[0].findings = [], f => f.last.rounds[0].base_sha = tip, f => f.diverged = true,
    f => f.last.fixes.pop(), f => f.last.fixes[0].before = 'passed', f => f.last.fixes[1].test = '',
    f => f.rows[4].verdict = 'NEEDS_EVIDENCE', f => f.rows[5].verdict = 'CLEAR',
    f => f.commit.parents.push({ sha: tip }), f => f.commit.parents[0].sha = tip,
    f => f.ciRun.event = 'workflow_dispatch', f => f.ciRun.head_sha = tip,
    f => f.ciRun.path = 'other.yml', f => f.ciRun.repository.full_name = 'other/repo',
    f => f.ciRun.head_repository.full_name = 'other/repo', f => f.ciRun.workflow_id++,
    f => f.ciRun.pull_requests[0].number++, f => f.ciRun.conclusion = 'failure',
    f => f.job.conclusion = 'skipped', f => f.job.name = 'verify-ignored-label', f => f.job.head_sha = tip,
  ]) {
    const f = campaign(63);
    change(f);
    assert.equal(await f.run(), 'failure', String(change));
  }
});

test('a withdrawal between technical and supplementary records or after the pair invalidates it', async () => {
  for (const n of [63, 66]) {
    for (const after of [false, true]) {
      const f = campaign(n);
      const step = f.last.rounds?.at(-1) || f.last;
      const objection = { ...f.rows[step.technical - 1], verdict: 'CHANGES', effort: undefined };
      if (after) f.rows.push(objection);
      else f.rows.splice(step.supplementary++ - 1, 0, objection);
      assert.equal(await f.run(), 'failure');
    }
  }
});

test('an empty trusted archive blocks the exception without disabling ordinary review', async () => {
  const { createRequire } = await import('node:module');
  const registry = createRequire(import.meta.url)('../.github/grouped-reviews.json');
  const original = registry.pulls;
  try {
    registry.pulls = {};
    assert.equal(await campaign(66).run(), 'failure');
    assert.equal(await campaign(63).run(), 'failure');
    assert.equal(await fixture().run(), 'success');
  } finally { registry.pulls = original; }
});

test('use the live stack target, recheck owner records, body and head at decision time', async () => {
  const ok = campaign(68);
  ok.pr.base.sha = ok.base;
  assert.equal(await ok.run(), 'success');
  for (const mutate of [
    f => f.pr.body += ' ', f => f.target = tip, f => f.pr.base.ref = 'moved',
    f => f.pr.user.id++, f => f.pr.merged = true, f => f.rows.pop(),
  ]) {
    const f = campaign(68);
    const comments = f.comments;
    let calls = 0;
    f.comments = () => {
      if (++calls === 2) mutate(f);
      return comments();
    };
    assert.notEqual(await f.run(), 'success', String(mutate));
  }
});

test('metadata events only wake the trusted consumer and cannot redirect the decision', async () => {
  const notification = read('.github/workflows/review-metadata.yml');
  assert.match(notification, /permissions: \{\}/);
  assert.doesNotMatch(notification, /checkout|artifact|\$\{\{|pull_request_target/);
  assert.match(workflow, /Review metadata/);
  assert.match(workflow, /\/scripts\/review-archive.cjs/);
  assert.match(workflow, /\/\.github\/grouped-reviews.json/);
  const f = campaign(66);
  f.context.eventName = 'workflow_run';
  f.context.payload.workflow_run = { event: 'pull_request', name: 'Review metadata',
    head_sha: f.pr.head.sha, pull_requests: [{ number: 75 }] };
  assert.equal(await f.run(), 'success');
  assert.equal(f.statuses.length, 1);
});

test('reject ambiguous receipts, extra approvals, invalid effort and mixed evidence', async () => {
  for (const mutate of [
    f => f.last.effort = 'low', f => f.last.round = 4, f => f.last.reviewer_model = astra,
    f => f.rows[0].target_sha = tip, f => f.rows[1].author_effort = 'medium',
    f => f.rows[1].findings = [null], f => f.rows[0].evidence_sha256 = 'bad',
    f => f.rows[1].review_id = archive.sources[1].astra, f => f.rows[1].base_sha = target,
    f => f.rows[1].head_sha = head, f => f.last.supplementary = 1,
    f => { const c = f.comments(); c[0].id = c[1].id; f.comments = () => c; },
    f => { const c = f.comments(); c[0].body += '\n```json\n{}\n```'; f.comments = () => c; },
  ]) {
    const f = campaign(66);
    mutate(f);
    assert.equal(await f.run(), 'failure', String(mutate));
  }
});

test('A1 target pushes invalidate stale approvals', async () => {
  const f = fixture();
  assert.equal(await f.run(), 'success');
  f.target = sha('5');
  f.context.eventName = 'workflow_run';
  f.context.payload.workflow_run = { event: 'push', name: 'Review metadata', head_branch: 'stack', head_sha: f.target };
  assert.equal(await f.run(), 'failure');
  assert.equal(f.statuses.length, 2);
  assert.match(read('.github/workflows/review-metadata.yml'), /push:/);
  assert.match(workflow, /workflow_run.event == 'push'/);
});

test('A1 default branch movement during evaluation replaces success with failure', async () => {
  const f = fixture();
  assert.equal(await f.run(), 'success');
  const comments = f.comments;
  f.comments = () => { f.tip = sha('5'); return comments(); };
  assert.equal(await f.run(), 'failure');
  assert.equal(f.statuses.length, 2);
});

for (const action of ['deleted', 'edited']) {
  test('A2 erased withdrawal remains binding after ' + action, async () => {
    for (const f of [fixture(), campaign(66)]) {
      const original = marker({ head_sha: f.pr.head.sha, verdict: 'REVOKED' }, 1);
      const payload = f.context.payload;
      Object.assign(payload, { action, comment: { id: 30, user: ownerUser, body: action === 'deleted' ? original : 'note' },
        changes: action === 'edited' ? { body: { from: original } } : undefined });
      assert.equal(await f.run(), 'failure');
      payload.action = 'created';
      payload.comment = { id: 31, user: ownerUser, body: 'unrelated' };
      delete payload.changes;
      assert.equal(await f.run(), 'failure');
      assert.equal(f.statuses.length, 2);
    }
  });
}

test('A2 unavailable history cannot authorize a pass', async () => {
  const f = fixture();
  f.historyUnavailable = true;
  assert.equal(await f.run(), 'failure');
});

test('A3 strings alone cannot prove a failed regression followed by success', async () => {
  for (const change of [
    f => delete f.last.fixes[0].before_run_id,
    f => f.ci['runs/16'].event = 'workflow_dispatch',
    f => f.ci['runs/16'].head_sha = head,
    f => f.ci['runs/16'].conclusion = 'success',
    f => f.ci['runs/16'].repository = { full_name: 'other/repo' },
    f => f.ci['runs/16/jobs'].jobs[0].steps[0].conclusion = 'success',
    f => f.ci['runs/16/jobs'].jobs[0].steps[0].completed_at = '2026-01-04T00:00:00Z',
    f => f.job.steps[0].conclusion = 'skipped',
    f => f.job.steps[0].name = 'unrelated',
    f => f.job.steps.push(f.job.steps[0]),
    f => f.last.fixes[0].test = 'other test',
    f => { f.last.fixes[0].id = 'fabricated'; f.rows[0].findings = ['fabricated']; },
  ]) {
    const f = campaign(63);
    change(f);
    assert.equal(await f.run(), 'failure', String(change));
  }
});

test('A4 a fresh body receipt supersedes the old one without carrying its votes', async () => {
  for (const count of [0, 1, 2]) {
    const f = fixture();
    const previous = f.comments();
    f.pr.body += '\nChanged description';
    f.build.pr_body_sha256 = bodyHash(f.pr);
    for (const vote of f.votes) vote.pr_body_sha256 = bodyHash(f.pr);
    const current = f.comments().slice(0, count + 1).map(c => ({ ...c, id: c.id + 3 }));
    f.comments = () => [...previous, ...current];
    assert.equal(await f.run(), count === 2 ? 'success' : 'pending');
  }
  const f = fixture();
  const comments = f.comments();
  f.comments = () => [...comments, { ...comments[0], id: 4 }];
  assert.equal(await f.run(), 'failure');
});

test('A4 preflight accepts a pending receipt refreshed by the trusted workflow', async () => {
  const { run, routes, f } = await preflightFixture();
  const refresh = { ...routes['actions/runs/14'], event: 'workflow_run' };
  assert.equal(await run({ 'actions/runs/14': refresh }), f.receipt());
  for (const event of ['push', 'workflow_dispatch']) {
    await assert.rejects(run({ 'actions/runs/14': { ...refresh, event } }));
  }
});

test('O1 preflight permits only outstanding confirmations of a verified final correction', async () => {
  for (const count of [0, 1]) {
    const { run, f, args } = await preflightFixture(true, count);
    await assert.rejects(run());
    assert.equal(await run({}, [...args, '--confirm', neon]), f.receipt());
    if (count) await assert.rejects(run({}, [...args, '--confirm', opus]));
    await assert.rejects(run({}, [...args, '--confirm', astra]));
  }
  const { run, args } = await preflightFixture();
  await assert.rejects(run({}, [...args, '--confirm', neon]));
});

test('A1 default updates recheck stacked PRs and ignore unrelated pushes', async () => {
  const f = fixture();
  f.context.eventName = 'workflow_run';
  const event = { event: 'push', name: 'Review metadata', head_branch: 'unrelated', head_sha: tip };
  f.context.payload.workflow_run = event;
  assert.equal(await f.run(), undefined);
  event.head_branch = 'main';
  f.targetPolicy = {};
  assert.equal(await f.run(), 'failure');
});

test('A1 upstream PR notifications refresh stacked targets without a branch workflow', async () => {
  const f = fixture();
  f.context.eventName = 'workflow_run';
  f.target = sha('5');
  f.context.payload.workflow_run = { event: 'pull_request', name: 'Review metadata',
    head_branch: 'stack', head_sha: f.target };
  assert.equal(await f.run(), 'failure');
  assert.match(read('.github/workflows/review-metadata.yml'), /synchronize/);
});

test('A2 a recorded withdrawal cannot disappear between two ordinary reads', async () => {
  const f = fixture();
  f.votes.push({ head_sha: head, verdict: 'REVOKED' });
  assert.equal(await f.run(), 'failure');
  f.votes.pop();
  assert.equal(await f.run(), 'failure');
});
