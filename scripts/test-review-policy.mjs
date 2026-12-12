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

function fixture(author = astra, final = false) {
  const reviewers = [author === astra ? opus : astra, neon];
  const build = { kind: 'build', repo, pr: 75, route: final ? 'BUILDER_FIXED' : 'REVIEW',
    author_model: author, author_effort: 'high', reviewers: reviewers.map(person),
    head_sha: head, base_sha: base, target_sha: target, round: final ? 3 : 1 };
  const pr = { number: 75, state: 'open', head: { sha: head }, base: { sha: target, repo: { full_name: repo } },
    body: 'Built-by: ' + author + '\nBuild-effort: high' };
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
  const votes = reviewers.map(model => ({ kind: 'verdict', reviewer_model: model, author_model: author,
    head_sha: head, base_sha: base, round: build.round, effort: 'high', verdict: 'APPROVE',
    ...(final ? { receipt_sha: receipt() } : {}) }));
  const context = { eventName: 'issue_comment', repo: { owner, repo: name }, sha: tip, runId: 14,
    payload: { issue: { number: 75, pull_request: {} }, repository: {
      full_name: repo, owner: ownerUser, default_branch: 'main' } } };
  const f = { context, pr, build, rounds, receipt, votes, targetPolicy: policy, tip, statuses: [], base };
  f.comments = () => [...rounds, build, ...votes].map((r, i) => ({
    id: i + 1, user: { ...ownerUser }, body: marker(r, !final && votes.includes(r) ? 1 : 2) }));
  const data = data => ({ data });
  const github = { paginate: async (_, args) => {
    assert.equal(args.issue_number, 75);
    return f.comments();
  }, rest: {
    issues: { listComments() {} },
    pulls: { get: async () => data(structuredClone(pr)) },
    repos: {
      getBranch: async () => data({ commit: { sha: f.tip } }),
      getContent: async ({ ref, path }) => {
        assert.equal(ref, target);
        assert.equal(path, '.github/review-models.json');
        return data({ content: Buffer.from(JSON.stringify(f.targetPolicy)).toString('base64') });
      },
      compareCommitsWithBasehead: async ({ basehead }) => {
        const [a] = basehead.split('...');
        return data({ merge_base_commit: { sha: a === target ? f.base : f.diverged ? sha('e') : a } });
      },
      createCommitStatus: async status => f.statuses.push(status),
    },
  } };
  f.run = async () => {
    const { run } = await import('./review-bound.cjs');
    await run({ context, github, core: { info() {} } });
    const status = f.statuses.at(-1);
    if (status) {
      assert.equal(status.sha, head);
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
  const source = { name: 'CI', event: 'workflow_dispatch', pull_requests: [{ number: 75 }] };
  f.context.payload.workflow_run = source;
  assert.equal(await f.run(), undefined);
  source.event = 'pull_request';
  assert.equal(await f.run(), 'success');
  const g = fixture();
  g.tip = head;
  assert.equal(await g.run(), undefined);
});

test('preflight requires deployed code, exact support and a proven receipt consumer for this PR', async () => {
  const { preflight } = await import('./review-preflight.cjs');
  const f = fixture();
  f.votes.length = 0;
  assert.equal(await f.run(), 'pending');
  const status = { ...f.statuses[0], creator: { login: 'github-actions[bot]' } };
  const files = Object.fromEntries(['.github/workflows/review-bound.yml', '.github/review-models.json',
    'scripts/review-bound.cjs', 'scripts/review-preflight.cjs'].map(path =>
    ['contents/' + path + '?ref=' + tip, { content: Buffer.from(read(path)).toString('base64') }]));
  const routes = {
    ...files, '': f.context.payload.repository, 'branches/main': { commit: { sha: tip } },
    'pulls/75': f.pr, ['compare/' + target + '...' + head + '?per_page=1']: { merge_base_commit: { sha: base } },
    ['contents/.github/review-models.json?ref=' + target]: files['contents/.github/review-models.json?ref=' + tip],
    'issues/75/comments?per_page=100': f.comments(), ['commits/' + head + '/statuses?per_page=100']: [status],
    'actions/workflows/review-bound.yml': { id: 72, state: 'active', path: '.github/workflows/review-bound.yml' },
    'actions/runs/14': { workflow_id: 72, event: 'issue_comment', head_sha: tip, conclusion: 'success', html_url: url },
  };
  const args = ['75', astra + '@high', opus + '@high', neon + '@high'];
  const run = (patch = {}, tokens = args) => preflight(tokens, key => {
    const data = { ...routes, ...patch }[key];
    assert.ok(data, key);
    return data;
  });
  assert.equal(await run(), f.receipt());
  for (const patch of [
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
