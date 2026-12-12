import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { vi } from 'vitest';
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

const fault = vi.hoisted(() => ({ step: 0, failAt: 0, policies: [] as string[], append: false, recreate: false }));
vi.mock('node:child_process', async importOriginal => {
  const real = await importOriginal<typeof import('node:child_process')>();
  return { ...real, spawnSync(command: string, args: string[], options: { cwd: string }) {
    if (command === 'python3' && fault.failAt) {
      const dir = options.cwd;
      fault.policies.push(JSON.parse(readFileSync(join(dir, 'config'), 'utf8')).policy);
      if (++fault.step === fault.failAt) {
        if (!fault.recreate) throw new Error('One failed batch');
        const result = real.spawnSync(command, args, options);
        appendFileSync(join(dir, 'book'), 'unexpected return');
        return result;
      }
      if (fault.append && fault.step > fault.failAt) appendFileSync(join(dir, 'journal'), '\nextra\t1');
    }
    return real.spawnSync(command, args, options);
  } };
});

it.each([4, 5])('restores and replays the saved policy after a failure at invocation %i', failAt => {
  Object.assign(fault, { step: 0, failAt, policies: [] });
  try {
    expect(() => rehearse('weekday')).toThrow('One failed batch');
    expect(fault.policies).toHaveLength(failAt + 1);
    expect(fault.policies.at(-1)).toBe('book');
  } finally { fault.failAt = 0; }
});

it('detects a simulated append during recovery verification', () => {
  Object.assign(fault, { step: 0, failAt: 4, policies: [], append: true });
  try {
    expect(() => rehearse('weekday')).toThrow('Journal did not reconcile');
  } finally { fault.failAt = 0; fault.append = false; }
});

it('recovers the checkpoint if the closing book reappears during final verification', () => {
  Object.assign(fault, { step: 0, failAt: 5, policies: [], recreate: true });
  try {
    expect(() => rehearse('weekday')).toThrow('Closing book reappeared');
    expect(fault.policies).toEqual(['book', 'book', 'none', 'weekday', 'weekday', 'book']);
  } finally { fault.failAt = 0; fault.recreate = false; }
});
