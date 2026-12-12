'use strict';

// Read-only. Run from a trusted checkout before requesting either review.
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const { records, evaluate } = require('./review-bound.cjs');
const repo = 'thepianistdirector/renewal-engine';
const workflow = '.github/workflows/review-bound.yml';
const policy = '.github/review-models.json';
const check = (ok, reason) => { if (!ok) throw new Error(reason); };

function api(key) {
  const path = key === 'user' ? 'user' : 'repos/' + repo + (key ? '/' + key : '');
  const pages = key.startsWith('issues/') ? ['--paginate', '--slurp'] : [];
  const result = JSON.parse(execFileSync('gh', ['api', path, ...pages], {
    stdio: ['ignore', 'pipe', 'pipe'], timeout: 15000, maxBuffer: 16 * 1024 * 1024,
  }));
  return pages.length ? result.flat() : result;
}

async function preflight(args, get = api) {
  const [n, author, first, second, mode, reviewer] = args;
  const reviewers = [first, second];
  const confirmation = args.length === 6 && mode === '--confirm' && reviewers.some(token => token.split('@')[0] === reviewer);
  check((args.length === 4 || confirmation) && /^[1-9][0-9]*$/.test(n) && Number.isSafeInteger(Number(n)),
    'Expected PR number and three exact model@effort arguments');
  const meta = get('');
  check(meta.full_name === repo && Number.isSafeInteger(meta.owner.id), 'Unexpected repository');
  check(meta.permissions?.push && get('user').id === meta.owner.id, 'Owner receipt path unavailable');
  const tip = () => get('branches/' + encodeURIComponent(meta.default_branch)).commit.sha;
  const sha = tip();
  const consumer = get('actions/workflows/review-bound.yml');
  check(consumer.state === 'active' && consumer.path === workflow, 'Inactive review consumer');
  const file = (path, ref) => Buffer.from(get('contents/' + path + '?ref=' + ref).content, 'base64');
  for (const path of [workflow, policy, '.github/workflows/review-metadata.yml',
    '.github/grouped-reviews.json', 'scripts/review-archive.cjs', 'scripts/review-bound.cjs', 'scripts/review-preflight.cjs']) {
    check(file(path, sha).equals(readFileSync(join(__dirname, '..', path))), 'Default branch differs at ' + path);
  }
  const pr = get('pulls/' + n);
  check(pr.number === Number(n) && pr.state === 'open' && !pr.locked && !pr.merged && pr.base.repo.full_name === repo, 'Unexpected PR');
  const liveTarget = () => get('branches/' + encodeURIComponent(pr.base.ref)).commit.sha;
  const target = liveTarget();
  check([target, sha, pr.head.sha].every(h => /^[0-9a-f]{40}$/.test(h)), 'Missing revision');
  check(isDeepStrictEqual(JSON.parse(file(policy, target)), require('../.github/review-models.json')),
    'Target model support differs');
  const mergeBase = (a, b) => get('compare/' + a + '...' + b + '?per_page=1').merge_base_commit.sha;
  const base = mergeBase(target, pr.head.sha);
  const read = () => records(get('issues/' + n + '/comments?per_page=100'), meta.owner);
  const entries = read();
  const { build, receipt, approved, confirmed } = await evaluate({ entries, pr, repo, base, target, mergeBase });
  if (confirmation) {
    check(build.route === 'BUILDER_FIXED' && !confirmed.has(reviewer), 'No outstanding confirmation for this model');
  } else check(build.route === 'REVIEW' && !approved, 'Final correction or review already in progress');
  const requested = build.reviewers.map(r => r.model + '@' + r.effort);
  check(author === build.author_model + '@' + build.author_effort && isDeepStrictEqual(requested, reviewers),
    'Panel or effort differs from the owner record');
  const status = get('commits/' + pr.head.sha + '/statuses?per_page=100').find(x => x.context === 'review-bound');
  check(status?.creator?.login === 'github-actions[bot]' && status.state === 'pending' &&
    status.description === 'Awaiting independent approvals ' + receipt, 'Missing receipt acknowledgement');
  const id = status.target_url?.match(/\/actions\/runs\/(\d+)$/)?.[1];
  check(id && status.target_url === 'https://github.com/' + repo + '/actions/runs/' + id, 'Missing run link');
  const run = get('actions/runs/' + id);
  check(run.path === workflow && run.status === 'completed' && run.workflow_id === consumer.id && run.html_url === status.target_url &&
    ['issue_comment', 'workflow_run'].includes(run.event) &&
    run.conclusion === 'success' && run.head_sha === sha, 'No successful receipt consumer on the default revision');
  check(isDeepStrictEqual(entries, read()), 'Evidence changed during preflight');
  const latest = get('pulls/' + n);
  check(latest.head.sha === pr.head.sha && latest.base.sha === pr.base.sha && latest.body === pr.body &&
    !latest.locked && !latest.merged && latest.user.id === pr.user.id && latest.base.ref === pr.base.ref &&
    latest.state === 'open' && tip() === sha && liveTarget() === target, 'Revision changed during preflight');
  return receipt;
}

if (require.main === module) {
  preflight(process.argv.slice(2)).then(receipt => console.log('Review path verified for ' + receipt))
    .catch(error => {
      console.error('STOP. ' + (error.status !== undefined ? 'GitHub read failed' : error.message));
      process.exitCode = 1;
    });
}

module.exports = { preflight };
