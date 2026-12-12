// Run the checked-in GitHub Script against synthetic events. No GitHub calls or status writes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../.github/' + file, import.meta.url), 'utf8');
const policy = JSON.parse(read('review-models.json'));
// Use the sole literal script at the end of the workflow.
const blocks = read('workflows/review-bound.yml').split(/^ +script: \|\r?\n/m);
assert.equal(blocks.length, 2);
const source = blocks[1];
assert.ok(source?.includes('approvedFamilies.size'));
const current = 'gpt-6.3-astra';
const previous = 'gpt-6.2-astra';
const opus = 'claude-opus-5-5';
const gemini = 'gemini-4-neon';
const sha = '1'.repeat(40);

async function verdict(author, reviewers, effort = 'high', base = policy, declaration = 'Built-by: ' + author) {
  const body = declaration + '\n' + (effort ? 'Build-effort: ' + effort : '');
  const comments = reviewers.map(([model, patch]) => ({
    user: { login: 'fixture' },
    body: '<!-- review-bound v1 -->\n```json\n' + JSON.stringify({
      author_model: author, head_sha: sha, round: 1, reviewer_model: model, reviewer_effort: 'high',
      verdict: 'APPROVE', ...patch,
    }) + '\n```',
  }));
  const results = [];
  const context = { eventName: 'pull_request_target', repo: { owner: 'fixture', repo: 'sample' },
    payload: { pull_request: { number: 1 } } };
  const github = {
    paginate: async () => comments,
    rest: {
      pulls: { get: async () => ({ data: { body, head: { sha }, base: { ref: 'main' } } }) },
      issues: { listComments() {} },
      repos: {
        async getContent({ ref, path }) {
          assert.equal(ref, 'main');
          assert.equal(path, '.github/review-models.json');
          return { data: { content: Buffer.from(JSON.stringify(base)).toString('base64') } };
        },
        async createCommitStatus(status) { results.push(status); },
      },
    },
  };
  await runInNewContext('(async () => {\n' + source + '\n})()', { github, context, Buffer, core: { info() {} } });
  assert.equal(results.length, 1);
  assert.equal(results[0].sha, sha);
  return results[0].state;
}

test('exact current model and two independent families at the same head', async () => {
  assert.equal(policy[current], 'openai');
  assert.equal(Object.hasOwn(policy, previous), false);
  assert.equal(await verdict(current, [[opus], [gemini]]), 'success');
  assert.equal(await verdict(opus, [[current, { reviewer_effort: 'xhigh' }], [gemini]]), 'success');
  assert.equal(await verdict(current, [[current], [gemini]]), 'failure');
  assert.equal(await verdict(current, [[opus], [gemini, { head_sha: '0'.repeat(40) }]]), 'failure');
  assert.equal(await verdict(current, [[opus], [gemini, { author_model: previous }]]), 'failure');
});

test('missing or low effort cannot qualify for current Astra work', async () => {
  for (const level of ['', 'medium', 'low', 'unknown']) {
    assert.equal(await verdict(current, [[opus], [gemini]], level), 'failure');
    assert.equal(await verdict(opus, [[current, { reviewer_effort: level }], [gemini]]), 'failure');
  }
  assert.equal(await verdict(current, [[opus], [gemini]], 'xhigh'), 'success');
  assert.equal(await verdict(current, [[opus], [gemini]], 'medium\nBuild-effort: high'), 'failure');
  assert.equal(await verdict(opus, [[current, { reviewer_effort: undefined }], [gemini]]), 'failure');
  assert.equal(await verdict(opus, [[current], [gemini], [current, { verdict: 'CHANGES', reviewer_effort: 'low' }]]), 'failure');
});

test('no aliases or rewritten history, and a proposed head cannot authorize itself', async () => {
  for (const id of [previous, 'gpt-6', 'gpt-6.3', current + '-high']) {
    assert.equal(await verdict(id, [[opus], [gemini]]), 'failure');
    assert.equal(await verdict(opus, [[id], [gemini]]), 'failure');
  }
  const historical = { [previous]: 'openai', [opus]: 'anthropic', [gemini]: 'google' };
  assert.equal(await verdict(previous, [[opus], [gemini]], '', historical), 'failure');
  assert.equal(await verdict(current, [[opus], [gemini]], 'high', historical), 'failure');
});

test('a stale target cannot authorize the retired model as author or reviewer', async () => {
  const stale = { ...policy, [previous]: 'openai' };
  assert.equal(await verdict(opus, [[previous], [gemini]], 'high', stale), 'failure');
  assert.equal(await verdict(current, [[opus], [gemini]], 'high', stale), 'failure');
  assert.equal(await verdict(previous, [[opus], [gemini]], 'high', stale), 'failure');
  const missing = { [opus]: 'anthropic', [gemini]: 'google' };
  assert.equal(await verdict(current, [[opus], [gemini]], 'high', missing), 'failure');
});

test('one complete author declaration must occupy one line', async () => {
  const valid = 'Built-by: ' + current;
  for (const line of ['Built-by:\n' + current, valid + ' extra', valid + '\n' + valid,
    valid + '\nBuilt-by: unknown', valid + '\nBuilt-by: ' + opus, 'Built-by:  \n' + valid,
    valid + '\nBuilt-by: two words', valid + '\n Built-by: ' + opus]) {
    assert.equal(await verdict(current, [[opus], [gemini]], 'high', policy, line), 'failure', line);
  }
  assert.equal(await verdict(current, [[opus], [gemini]], 'high', policy, 'Summary\r\n' + valid + '\r'), 'success');
});

test('v1 effort is checked and contradictory effort fields fail closed', async () => {
  const review = patch => verdict(opus, [[current, patch], [gemini]]);
  for (const effort of ['high', 'xhigh']) {
    assert.equal(await review({ effort, reviewer_effort: undefined }), 'success');
  }
  for (const effort of ['medium', 'low', '', null, 1]) {
    assert.equal(await review({ effort, reviewer_effort: 'high' }), 'failure');
    assert.equal(await review({ effort, reviewer_effort: undefined }), 'failure');
  }
  assert.equal(await review({ effort: 'high', reviewer_effort: 'low' }), 'failure');
});

test('malformed duplicate author effort cannot override a weak declaration', async () => {
  for (const line of ['high\n  Build-effort: low', 'high\nBuild-effort : medium', 'high\nbuild-effort: unknown']) {
    assert.equal(await verdict(current, [[opus], [gemini]], line), 'failure');
  }
});
