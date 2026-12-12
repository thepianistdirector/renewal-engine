'use strict';

// Historical contract adapted from build-commons at 83ac4e327a241276479d77bacda5b25272d54f85.
// Only files from the pinned default-branch checkout supply policy.
const { createHash } = require('node:crypto');
const archive = require('../.github/grouped-reviews.json');
const project = 'thepianistdirector/renewal-engine';
// The supplied archive pins the last round. Preserve the two earlier public
// review bindings for the sole corrected candidate separately.
const earlier = {
  63: [
    ['ce9e31c881488d28c0596ee84aa603ccec447b06', 'CHANGES', 'FINDINGS'],
    ['ae555c63deba88f58b8868c94d0f04d3b63bb192', 'APPROVE', 'FINDINGS'],
  ],
};
const astra = 'gpt-6.3-astra';
const opus = 'claude-opus-5-5';
const check = ok => { if (!ok) throw new Error('Unverified archived evidence'); };
const text = s => typeof s === 'string' && s.trim().length > 0;
const digest = s => text(s) && /^[a-f0-9]{64}$/.test(s);
const strong = e => e === 'high' || e === 'xhigh';
const bodyHash = body => createHash('sha256').update(body.trim()).digest('hex');

// Public repository Actions reads only. No token, redirects or additional workflow grants.
async function publicCI(path) {
  const response = await fetch('https://api.github.com/repos/' + project + '/actions/' + path,
    { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(10000) });
  check(response.ok);
  return response.json();
}

async function verifiedJob(readCI, workflow, number, id, heads, outcome) {
  check(Number.isSafeInteger(id) && id > 0);
  const run = await readCI('runs/' + id);
  const head = run.head_sha;
  check(run.id === id && run.workflow_id === workflow.id && run.path === workflow.path &&
    run.event === 'pull_request' && heads.has(head) && run.status === 'completed' &&
    run.conclusion === outcome && run.repository.full_name === project && run.head_repository.full_name === project &&
    run.pull_requests.some(p => p.number === number && p.head.sha === head));
  const { jobs } = await readCI('runs/' + id + '/jobs');
  const matches = jobs.filter(j => j.name === 'verify');
  check(matches.length === 1 && matches[0].run_id === id && matches[0].head_sha === head &&
    matches[0].status === 'completed' && matches[0].conclusion === outcome);
  return matches[0];
}

function regression(job, name) {
  const steps = job.steps.filter(s => s.name === name);
  check(steps.length === 1 && steps[0].status === 'completed' && steps[0].conclusion === job.conclusion);
  return steps[0];
}

async function verifyCorrection(record, findings, pr, parent, getCommit, readCI) {
  check(findings.size && Array.isArray(record.fixes) && record.fixes.length === findings.size);
  check(record.reviewed_parent === parent && text(record.checks));
  const head = pr.head.sha;
  const commit = await getCommit(head);
  check(commit.sha === head && commit.parents.length === 1 && commit.parents[0].sha === parent);
  const workflow = await readCI('workflows/ci.yml');
  check(workflow.path === '.github/workflows/ci.yml' && Number.isSafeInteger(workflow.id));
  const green = await verifiedJob(readCI, workflow, pr.number, record.check_run_id, new Set([head]), 'success');
  const failures = new Map();
  for (const fix of record.fixes) {
    const heads = findings.get(fix.id);
    check(heads && [fix.finding, fix.correction, fix.test, fix.before, fix.after].every(text));
    check(fix.before.trim() !== fix.after.trim() && !/[\]\r\n]/.test(fix.id) && !/[\r\n]/.test(fix.test));
    findings.delete(fix.id);
    // Text alone never qualifies. Bind each named step to authenticated Actions
    // results on a reviewed revision carrying this finding and on the correction.
    const id = fix.before_run_id;
    if (!failures.has(id)) {
      failures.set(id, await verifiedJob(readCI, workflow, pr.number, id, heads, 'failure'));
    }
    const red = failures.get(id);
    check(heads.has(red.head_sha));
    const name = 'Regression [' + fix.id + '] ' + fix.test;
    const end = regression(red, name).completed_at;
    const start = regression(green, name).started_at;
    check(text(end) && text(start) && Date.parse(end) < Date.parse(start));
  }
}

async function archived({ entries, pr, repo, owner, base, target, mergeBase, getCommit, readCI = publicCI }) {
  const pin = archive.pulls?.[pr.number];
  check(repo === project && archive.repository === project && pin && pr.number !== 75);
  check(pr.user.id === owner.id && pr.user.login === owner.login && pr.head.repo.full_name === project);
  const head = pr.head.sha;
  const { record: last } = entries.at(-1);
  check(last.effort === undefined && last.reviewer_effort === undefined);
  const fixed = last.kind === 'builder_correction' && last.verdict === 'BUILDER_FIXED';
  check(fixed || (last.kind === 'grouped_review' && last.verdict === 'RECORDED'));
  check(last.mode === 'neon-quota-outage' && last.repo === repo && last.pull_number === pr.number &&
    last.reviewer_model === undefined && last.author_model === astra && strong(last.author_effort) &&
    last.pr_body_sha256 === bodyHash(pr.body) && last.head_sha === head && last.target_sha === target &&
    last.base_sha === base && pin.candidate === head && last.round === 3 && pin.round === last.round);
  check(digest(pin.digest) && pin.digest === last.evidence_sha256 && digest(archive.quotaEvidence) &&
    last.quota_evidence_sha256 === archive.quotaEvidence && archive.quotaEvidence !== pin.digest);
  const steps = fixed ? last.rounds : [last];
  check(Array.isArray(steps) && steps.length === (fixed ? 3 : 1));
  const final = steps.at(-1);
  check(pin.reviewed === final.head_sha && pin.base === final.base_sha && pin.opus === 'APPROVE');
  check(fixed ? pin.reviewed !== head && pin.astra === 'FINDINGS' : pin.astra === 'CLEAR');
  const sources = new Set(), findings = new Map();
  // The referenced records must be the uninterrupted final sequence. An objection
  // between the two results, even one without effort or a reviewer, invalidates it.
  const pairCount = steps.length * 2;
  check(entries.length >= pairCount + 1 && entries.at(-1).version === 1);
  const start = entries.length - pairCount - 1;
  check(entries.slice(0, start).every(e => e.record.head_sha !== head &&
    e.record.head_sha !== pin.reviewed && e.record.head_sha?.match(/^[a-f0-9]{40}$/)));
  for (const [i, step] of steps.entries()) {
    check(step.round === (fixed ? i + 1 : 3) && await mergeBase(target, step.head_sha) === step.base_sha);
    if (i) {
      const prev = steps[i - 1].head_sha;
      check(prev === step.head_sha || await mergeBase(prev, step.head_sha) === prev);
    }
    const pair = entries.slice(start + 2 * i, start + 2 * i + 2);
    const [technical, supplementary] = pair.map(e => e.record);
    check(pair[0].id === step.technical && pair[1].id === step.supplementary);
    check(technical.reviewer_model === opus && supplementary.reviewer_model === astra);
    check(['APPROVE', 'CHANGES', 'NEEDS_EVIDENCE'].includes(technical.verdict) &&
      ['CLEAR', 'FINDINGS'].includes(supplementary.verdict));
    check(digest(technical.pr_body_sha256) && technical.pr_body_sha256 === supplementary.pr_body_sha256);
    const [reviewed, primary, secondary] = step === final
      ? [pin.reviewed, pin.opus, pin.astra] : earlier[pr.number][i];
    check(step.head_sha === reviewed && step.base_sha === pin.base);
    check(technical.verdict === primary && supplementary.verdict === secondary);
    for (const { record: r, version } of pair) {
      if (r.target_sha !== undefined) check(r.target_sha === target);
      if (r.repo !== undefined) check(r.repo === repo);
      if (r.pull_number !== undefined) check(r.pull_number === pr.number);
      const role = r === technical ? 'opus' : 'astra';
      check(version === 1 && strong(r.effort) && (r.reviewer_effort === undefined || r.reviewer_effort === r.effort));
      check(r.round === step.round && r.head_sha === step.head_sha && r.base_sha === step.base_sha &&
        r.author_model === astra && r.author_effort === last.author_effort);
      check(digest(r.review_id) && r.review_id === archive.sources[step.round][role] && !sources.has(r.review_id));
      sources.add(r.review_id);
      if (!fixed) check(r.pr_body_sha256 === last.pr_body_sha256);
      if (!fixed || r.evidence_sha256 !== undefined) check(r.evidence_sha256 === pin.digest);
      check(Array.isArray(r.findings) && r.findings.every(text));
      check(['APPROVE', 'CLEAR'].includes(r.verdict) ? !r.findings.length : r.findings.length > 0);
      for (const finding of r.findings) {
        if (!findings.has(finding)) findings.set(finding, new Set());
        findings.get(finding).add(step.head_sha);
      }
    }
  }
  if (fixed) await verifyCorrection(last, findings, pr, pin.reviewed, getCommit, readCI);
  return fixed ? 'Verified archived correction and PR CI' : 'Verified archived Opus approval and Astra CLEAR';
}

module.exports = { archived, bodyHash };
