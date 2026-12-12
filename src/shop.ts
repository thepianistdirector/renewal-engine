#!/usr/bin/env node
import { compare, rules, type Rule } from './shop/settlement.js';

const [operation, value, format, ...extra] = process.argv.slice(2);
function attempt(run: () => void) {
  try { run(); } catch {
    console.error('Inconclusive: could not complete shop analysis');
    process.exitCode = 2;
  }
}

if (operation === 'compare' && rules.includes(value as Rule) && !extra.length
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
  process.exitCode = 2;
}
