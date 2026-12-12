import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';
import { compare, season, observe, reconcile } from '../src/shop/settlement.js';

it('exposes a dependency even when every connected result agrees', () => {
  const report = compare('fallback');
  expect(report.connected.mismatches).toEqual([]);
  expect(report.connected.reads.length).toBeGreaterThan(0);
  expect(report.cutoff.reads).toEqual(report.connected.reads);
  expect(report.cutoff.mismatches.some(d => d.id === '2024-03-29/trade' && d.field === 'error')).toBe(true);
  expect(report.decision).toBe('blocked');
});

it('rejects both a missing hold and the tempting calendar-end fix', () => {
  const wrong = compare('calendar');
  expect(wrong.cutoff.reads).toEqual([]);
  const affected = new Set(wrong.cutoff.mismatches.map(d => d.id));
  expect([...affected]).toEqual(['2024-03-29/trade', '2024-03-31/trade']);
  expect(wrong.cutoff.mismatches.map(d => d.field)).toContain('postings');
  expect(wrong.decision).toBe('blocked');
  expect(compare('none').cutoff.mismatches).toHaveLength(6);
});

it('requires a sensitive comparison and includes explicit rejected transactions', () => {
  const report = compare('weekday');
  expect(report.decision).toBe('matched');
  expect(report.cases).toBe(185);
  expect(report.control).toEqual(['2024-01-31/trade', '2024-02-29/trade', '2024-03-29/trade']);
  expect(observe(season().at(-1)!, 'weekday')).toEqual({ paid: null, error: 'INVALID_AMOUNT', postings: [] });
  expect(compare('weekday', season().filter(t => t.channel === 'retail')).decision).toBe('inconclusive');
  expect(compare('weekday', []).decision).toBe('inconclusive');
  const old = observe(season()[0]!, 'legacy');
  expect(reconcile('one', old, { ...old, postings: [] }).map(d => d.field)).toEqual(['postings']);
});

it('prints the failing transaction, exact field, outcome and limits from the built CLI', () => {
  for (const [rule, code] of [['calendar', 1], ['fallback', 1], ['weekday', 0], ['typo', 2]] as const) {
    const run = spawnSync(process.execPath, ['dist/shop.js', 'compare', rule], { encoding: 'utf8' });
    expect(run.status).toBe(code);
    if (code === 1) expect(run.stdout).toContain('2024-03-29/trade');
    if (code !== 2) expect(run.stdout).toContain('Unmeasured');
  }
});

it('reports all three controls and the full comparison through --json', () => {
  const run = spawnSync(process.execPath, ['dist/shop.js', 'compare', 'weekday', '--json'], { encoding: 'utf8' });
  expect(run.status).toBe(0);
  const result = JSON.parse(run.stdout);
  expect(result).toEqual(compare('weekday'));
  expect(result.control).toEqual(['2024-01-31/trade', '2024-02-29/trade', '2024-03-29/trade']);
});

it.each(['', '--json'])('treats a comparison output failure as inconclusive (%s)', format => {
  const script = `
    process.argv = ['node', 'dist/shop.js', 'compare', 'weekday', ...process.argv.slice(1)];
    console.log = () => { throw new Error('output failed'); };
    await import('./dist/shop.js');
  `;
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', script, '--', ...(format ? [format] : [])],
    { encoding: 'utf8' });
  expect(run.status).toBe(2);
  expect(run.stderr).toMatch(/inconclusive/i);
});
