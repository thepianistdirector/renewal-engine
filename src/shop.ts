#!/usr/bin/env node
import { localFiles } from './shop/files.js';
import { rehearse } from './shop/checkpoint.js';
import { advise, dependencyMap } from './shop/adviser.js';
import { compare, rules, type Rule } from './shop/settlement.js';

function attempt(run: () => void) {
  try { run(); } catch {
    console.error('Inconclusive: could not complete shop analysis');
    process.exitCode = 2;
  }
}

const [operation, value, format, ...extra] = process.argv.slice(2);
if (operation && ['init', 'export', 'preview', 'accept', 'check'].includes(operation)) {
  try {
    process.exitCode = localFiles(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid JSON' : error instanceof Error ? error.message : 'File error');
    process.exitCode = 2;
  }
} else if (operation === 'rehearse' && (value === 'calendar' || value === 'weekday' || value === 'interrupt')
    && format === undefined) {
  try {
    const report = rehearse(value);
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.decision === 'matched' ? 0 : report.decision === 'blocked' ? 1 : 2;
  } catch (error) {
    console.error('Inconclusive:', error instanceof Error ? error.message : 'Rehearsal failed');
    process.exitCode = 2;
  }
} else if (operation === 'map' && value === undefined) {
  attempt(() => console.log(JSON.stringify(dependencyMap(), null, 2)));
} else if (operation === 'advise' && (value === 'winter' || value === 'reviewed') && format === undefined) {
  attempt(() => {
    const plan = advise(value);
    console.log(JSON.stringify(plan, null, 2));
    process.exitCode = plan.decision === 'matched' ? 0 : plan.decision === 'blocked' ? 1 : 2;
  });
} else if (operation === 'compare' && rules.includes(value as Rule) && !extra.length
    && (format === undefined || format === '--json')) {
  attempt(() => {
    const result = compare(value as Rule);
    if (format) console.log(JSON.stringify(result, null, 2));
    else {
      console.log(`Shop Q1 2024 | ${result.rule} | ${result.cases} transactions`);
      for (const key of ['connected', 'cutoff'] as const) {
        const run = result[key];
        console.log(`${key}: ${run.reads.length} old book calls, ${run.mismatches.length} differences`);
        for (const diff of run.mismatches) {
          console.log(`  ${diff.id} ${diff.field} ${JSON.stringify(diff.expected)} -> ${JSON.stringify(diff.actual)}`);
        }
      }
      console.log('Missing-hold control:', result.control.join(', ') || 'escaped');
      console.log('Unmeasured:', result.limits.join(', '));
      console.log(result.decision);
    }
    process.exitCode = result.decision === 'matched' ? 0 : result.decision === 'blocked' ? 1 : 2;
  });
} else {
  console.error('Usage: node dist/shop.js compare <fallback|none|calendar|weekday> [--json]');
  console.error('       node dist/shop.js map | advise <winter|reviewed>');
  console.error('       node dist/shop.js rehearse <calendar|weekday|interrupt>');
  console.error('       node dist/shop.js init <policy> | export <policy> <new-folder> <case>...');
  console.error('       node dist/shop.js preview <policy> <reply> | accept <policy> <reply> <review-id> <new-file>');
  console.error('       node dist/shop.js check <policy>');
  process.exitCode = 2;
}
