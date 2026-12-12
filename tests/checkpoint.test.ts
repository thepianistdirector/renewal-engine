import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';
import { rehearse } from '../src/shop/checkpoint.js';

it('keeps the first upgrade and rolls the Python replacement back on a business mismatch', () => {
  const r = rehearse('calendar');
  expect(r.decision).toBe('blocked');
  expect(r.differences.map(x => x.id)).toEqual([
    '2024-03-29/trade', '2024-03-29/trade', '2024-03-31/trade', '2024-03-31/trade',
  ]);
  expect(r.checkpoint).not.toEqual(r.original);
  expect(r.after).toEqual(r.checkpoint);
  expect(r.active).toEqual({ input: 'jsonl/2', settlement: 'book/1' });
  expect(r.replayed).toBe(185);
  expect(r.stoppedAt).toBe(2);
  expect(r.postings).toEqual({ missing: 0, duplicate: 0 });
});

it('recovers a partially converted journal and replays before declaring recovery', () => {
  const r = rehearse('interrupt');
  expect(r.partialRows).toBe(17);
  expect(r.decision).toBe('interrupted');
  expect(r.after).toEqual(r.checkpoint);
  expect(r.replayed).toBe(185);
  expect(r.postings).toEqual({ missing: 0, duplicate: 0 });
});

it('proves both upgrades on a corrected run with the book disconnected', () => {
  const r = rehearse('weekday');
  expect(r.active).toEqual({ input: 'jsonl/2', settlement: 'independent/2' });
  expect(r.after.input).toBe(r.checkpoint.input);
  expect(r.after.journal).not.toBe(r.checkpoint.journal);
  expect(r.decision).toBe('matched');
  expect(r.differences).toEqual([]);
  expect(r.replayed).toBe(185);
  expect(r.probes).toEqual(['2024-01-31/trade', '2024-02-29/trade', '2024-03-29/trade']);
});

it.each([['calendar', 1], ['weekday', 0], ['interrupt', 2]] as const)('prints evidence for %s', (mode, status) => {
  const run = spawnSync(process.execPath, ['dist/shop.js', 'rehearse', mode], { encoding: 'utf8' });
  expect(run.status, run.stderr).toBe(status);
  const report = JSON.parse(run.stdout);
  expect(report.runtime.python).toMatch(/^3\./);
  expect(report.replayed).toBe(185);
  expect(report.after.input).toBe(report.checkpoint.input);
});
