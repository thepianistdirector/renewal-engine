#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { reviewHtml } from './shop/report.js';
import { localFiles } from './shop/files.js';
import { invoke } from './shop/operations.js';
import { rules, type Rule } from './shop/settlement.js';

function attempt(run: () => void) {
  try { run(); } catch {
    console.error('Inconclusive: could not complete shop analysis');
    process.exitCode = 2;
  }
}

const [operation, value, format, ...extra] = process.argv.slice(2);
if (operation === 'report' && value && !value.startsWith('-') && format === undefined) {
  try {
    const html = reviewHtml();
    writeFileSync(value, html, { flag: 'wx', mode: 0o600 });
    console.log('Review created. Open the HTML file offline.');
  } catch {
    console.error('Could not create the report. Check Python, fixture results and the new output path.');
    process.exitCode = 2;
  }
} else if (operation && ['init', 'export', 'preview', 'accept', 'check'].includes(operation)) {
  try {
    process.exitCode = localFiles(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid JSON' : error instanceof Error ? error.message : 'File error');
    process.exitCode = 2;
  }
} else if (operation === 'rehearse' && (value === 'calendar' || value === 'weekday' || value === 'interrupt')
    && format === undefined) {
  try {
    const report = invoke('recovery.rehearse', { mode: value });
    if (!('stoppedAt' in report)) throw new Error('Unexpected rehearsal result');
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.decision === 'matched' ? 0 : report.decision === 'blocked' ? 1 : 2;
  } catch (error) {
    console.error('Inconclusive:', error instanceof Error ? error.message : 'Rehearsal failed');
    process.exitCode = 2;
  }
} else if (operation === 'window' && value === undefined) {
  try {
    const result = invoke('migration.window', {});
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = 'order' in result && result.order.length ? 0 : 1;
  } catch {
    console.error('Inconclusive: could not run the compatibility matrix');
    process.exitCode = 2;
  }
} else if (operation === 'map' && value === undefined) {
  attempt(() => console.log(JSON.stringify(invoke('estate.map', {}), null, 2)));
} else if (operation === 'advise' && (value === 'winter' || value === 'reviewed') && format === undefined) {
  attempt(() => {
    const plan = invoke('migration.plan', { mode: value });
    if (!('proposal' in plan)) throw new Error('Unexpected plan');
    console.log(JSON.stringify(plan, null, 2));
    process.exitCode = plan.decision === 'matched' ? 0 : plan.decision === 'blocked' ? 1 : 2;
  });
} else if (operation === 'compare' && rules.includes(value as Rule) && !extra.length
    && (format === undefined || format === '--json')) {
  attempt(() => {
    const result = invoke('behavior.compare', { rule: value });
    if (!('cutoff' in result)) throw new Error('Unexpected comparison');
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
  console.error('       node dist/shop.js map | window | advise <winter|reviewed>');
  console.error('       node dist/shop.js rehearse <calendar|weekday|interrupt>');
  console.error('       node dist/shop.js init <policy> | export <policy> <new-folder> <case>...');
  console.error('       node dist/shop.js preview <policy> <reply> | accept <policy> <reply> <review-id> <new-file>');
  console.error('       node dist/shop.js check <policy> | report <new.html>');
  process.exitCode = 2;
}
