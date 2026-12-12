#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const QUESTS_PATH = path.join(REPO_ROOT, 'tanduna/quests.json');
const ALLOWED_DIFFICULTIES = new Set(['starter', 'intermediate', 'advanced']);
const ALLOWED_MILESTONES = new Set(['W1', 'W2', 'W3', 'W4', 'W5', 'W6']);

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exitCode = 1;
}

if (!fs.existsSync(QUESTS_PATH)) {
  fail(`Missing quests file at ${QUESTS_PATH}`);
  process.exit(1);
}

let data;
try {
  data = JSON.parse(fs.readFileSync(QUESTS_PATH, 'utf8'));
} catch (err) {
  fail(`Invalid JSON in ${QUESTS_PATH}: ${err.message}`);
  process.exit(1);
}

if (typeof data !== 'object' || data === null) {
  fail('Root value must be a JSON object');
  process.exit(1);
}

if (data.project !== 'renewal-engine') {
  fail(`Expected project "renewal-engine", got ${JSON.stringify(data.project)}`);
}
if (data.repository !== 'https://github.com/thepianistdirector/renewal-engine') {
  fail(`Unexpected repository URL: ${JSON.stringify(data.repository)}`);
}
if (data.license !== 'AGPL-3.0') {
  fail(`Expected license "AGPL-3.0", got ${JSON.stringify(data.license)}`);
}

if (!Array.isArray(data.quests)) {
  fail('Root "quests" field must be an array');
  process.exit(1);
}

if (data.quests.length < 6) {
  fail(`Expected at least 6 quests in tanduna/quests.json, found ${data.quests.length}`);
}

const seenIds = new Set();
const seenIssues = new Set();

for (const [index, q] of data.quests.entries()) {
  const prefix = `quests[${index}] (${q?.id ?? 'unknown'})`;

  if (typeof q !== 'object' || q === null) {
    fail(`${prefix}: must be an object`);
    continue;
  }

  const requiredStrings = [
    'id',
    'title',
    'objective',
    'test_command',
    'expected_deliverable',
    'difficulty',
    'milestone',
    'github_issue',
  ];
  for (const field of requiredStrings) {
    if (typeof q[field] !== 'string' || q[field].trim().length === 0) {
      fail(`${prefix}: "${field}" must be a non-empty string`);
    }
  }

  if (typeof q.id === 'string') {
    if (seenIds.has(q.id)) {
      fail(`${prefix}: duplicate quest id "${q.id}"`);
    }
    seenIds.add(q.id);
  }

  if (!ALLOWED_DIFFICULTIES.has(q.difficulty)) {
    fail(`${prefix}: invalid difficulty "${q.difficulty}"`);
  }

  if (!ALLOWED_MILESTONES.has(q.milestone)) {
    fail(`${prefix}: invalid milestone "${q.milestone}"`);
  }

  if (!Array.isArray(q.acceptance_criteria) || q.acceptance_criteria.length === 0) {
    fail(`${prefix}: "acceptance_criteria" must be a non-empty array of strings`);
  } else if (q.acceptance_criteria.some((item) => typeof item !== 'string' || item.trim().length === 0)) {
    fail(`${prefix}: every entry in "acceptance_criteria" must be a non-empty string`);
  }

  if (!Array.isArray(q.scope_paths) || q.scope_paths.length === 0) {
    fail(`${prefix}: "scope_paths" must be a non-empty array of strings`);
  } else if (q.scope_paths.some((item) => typeof item !== 'string' || item.trim().length === 0)) {
    fail(`${prefix}: every entry in "scope_paths" must be a non-empty string`);
  }

  if (!Array.isArray(q.depends_on)) {
    fail(`${prefix}: "depends_on" must be an array of strings`);
  } else if (q.depends_on.some((item) => typeof item !== 'string' || item.trim().length === 0)) {
    fail(`${prefix}: every entry in "depends_on" must be a non-empty string`);
  }

  if (typeof q.good_first_issue !== 'boolean') {
    fail(`${prefix}: "good_first_issue" must be a boolean`);
  }

  if (
    typeof q.github_issue === 'string' &&
    !/^https:\/\/github\.com\/thepianistdirector\/renewal-engine\/issues\/\d+$/.test(q.github_issue)
  ) {
    fail(`${prefix}: "github_issue" must point to a renewal-engine GitHub issue URL`);
  } else if (typeof q.github_issue === 'string') {
    if (seenIssues.has(q.github_issue)) {
      fail(`${prefix}: duplicate github_issue "${q.github_issue}"`);
    }
    seenIssues.add(q.github_issue);
  }
}

if (!process.exitCode) {
  const plan = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'tanduna/quarter-plan.json'), 'utf8'));
  if (!Array.isArray(plan?.waves) || !Array.isArray(plan.superseded)) {
    fail('Quarter plan requires waves and superseded arrays');
    process.exit(1);
  }
  const validId = id => typeof id === 'string' && id.trim().length > 0;
  for (const [label, waves] of [['catalog', data.waves], ['quarter', plan.waves]]) {
    const ids = new Set();
    if (!Array.isArray(waves)) {
      fail(`Missing waves in ${label}`);
      process.exit(1);
    }
    for (const wave of waves) {
      if (!validId(wave?.id) || ids.has(wave.id)) {
        fail(`Missing or duplicate wave ID in ${label}`);
        process.exit(1);
      }
      ids.add(wave.id);
    }
  }
  const replacements = new Map();
  const active = new Map(data.quests.map(q => [q.id, q]));
  const taskIds = new Set();
  const planned = new Set();
  const visiting = new Set();
  const visited = new Set();

  function visit(id) {
    if (visiting.has(id)) return fail(`Dependency cycle at ${id}`);
    if (visited.has(id)) return;
    const quest = active.get(id);
    if (!quest) return fail(`Unknown prerequisite ${id}`);
    if ('integration_requires' in quest && (!Array.isArray(quest.integration_requires)
        || !quest.integration_requires.length || !quest.integration_requires.every(validId))) {
      return fail(`Invalid integration_requires for ${id}`);
    }
    visiting.add(id);
    const dependencies = quest.depends_on.concat(quest.integration_requires ?? []);
    if (new Set(dependencies).size !== dependencies.length) fail(`Duplicate prerequisite for ${id}`);
    dependencies.forEach(visit);
    visiting.delete(id);
    visited.add(id);
  }

  for (const wave of plan.waves) {
    const catalog = data.waves.find(w => w.id === wave.id);
    if (!catalog || !validId(catalog.outcome) || catalog.outcome !== wave.outcome) {
      fail(`Inconsistent demo for ${wave.id}`);
    }
    for (const { id, taskId } of wave.quests) {
      const quest = active.get(id);
      if (!validId(taskId) || !quest || quest.tanduna_task_id !== taskId || quest.milestone !== wave.id) {
        fail(`Inconsistent quarter mapping for ${id}`);
      }
      if (planned.has(id) || taskIds.has(taskId)) fail(`Repeated mapping for ${id}`);
      planned.add(id);
      taskIds.add(taskId);
    }
  }
  for (const q of data.quests) {
    visit(q.id);
    if (!Array.isArray(q.replaces ?? [])) {
      fail(`Invalid replaces list for ${q.id}`);
    } else {
      for (const old of q.replaces ?? []) {
        if (!validId(old) || replacements.has(old)) fail(`Invalid or repeated replacement ${old}`);
        replacements.set(old, q.id);
      }
    }
    if (!planned.has(q.id)) fail(`Missing quarter mapping for ${q.id}`);
    for (const key of ['first_step', 'exclusions', 'review_check']) {
      if (typeof q[key] !== 'string' || !q[key].trim()) fail(`Missing ${key} for ${q.id}`);
    }
  }
  for (const { id, taskId, replacedBy } of plan.superseded) {
    if (!validId(taskId) || planned.has(id) || taskIds.has(taskId) || !replacements.has(id) || replacements.get(id) !== replacedBy) {
      fail(`Invalid replacement for ${id}`);
    }
    replacements.delete(id);
    planned.add(id);
    taskIds.add(taskId);
  }
  for (const id of replacements.keys()) fail(`Missing replacement for ${id}`);
}

if (!process.exitCode) {
  console.log(`OK: validated ${data.quests.length} quests in tanduna/quests.json`);
}
