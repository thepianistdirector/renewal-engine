import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';
import { packet, preview, newPolicy } from '../src/shop/handoff.js';

const selected = ['2024-03-29/trade', '2024-03-31/trade'];
const base = JSON.stringify({ ...newPolicy(), note: 'manual-only' });

it('shares only selected synthetic cases, never private notes', () => {
  const p = packet(base, selected);
  expect(p.evidence.examples.map(e => e.sale.id)).toEqual(selected);
  expect(JSON.stringify(p)).not.toContain('manual-only');
  expect(JSON.stringify(p)).not.toContain('2024-01-31');
  expect(() => packet(base, [])).toThrow('Select');
  expect(() => packet(base, ['unknown'])).toThrow('Unknown');
  expect(() => packet(base, [...selected, ...selected])).toThrow('Select');
});

it('treats an agent reply as data and rejects overreach, invalid versions and stale input', () => {
  const { proposal } = packet(base, selected);
  expect(preview(base, proposal).decision).toBe('blocked');
  for (const patch of [{ note: 'overwrite' }, { script: 'no' }, { rule: 'surprise' }, { version: 2 }]) {
    expect(() => preview(base, { ...proposal, ...patch })).toThrow();
  }
  expect(() => preview(base + ' ', proposal)).toThrow('Stale');
});

it('reviews, rejects, corrects and saves only to a new file with a fresh review ID', ({ onTestFinished }) => {
  const dir = mkdtempSync(join(tmpdir(), 'handoff-'));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  const command = (expected: number, ...args: string[]) => {
    const result = spawnSync(process.execPath, [join(process.cwd(), 'dist/shop.js'), ...args],
      { cwd: dir, encoding: 'utf8', timeout: 5000 });
    expect(result.status, result.stderr).toBe(expected);
    return result.stdout;
  };
  const read = (name: string) => readFileSync(join(dir, name), 'utf8');
  command(0, 'init', 'policy.json');
  writeFileSync(join(dir, 'policy.json'), base);
  command(0, 'export', 'policy.json', 'packet', ...selected);
  expect(readdirSync(join(dir, 'packet')).sort()).toEqual(['README.md', 'evidence.json', 'proposal.json']);
  const file = 'packet/proposal.json';
  const wrong = JSON.parse(command(1, 'preview', 'policy.json', file));
  command(1, 'accept', 'policy.json', file, wrong.reviewId, 'unsafe.json');
  const proposal = JSON.parse(read(file));
  writeFileSync(join(dir, file), JSON.stringify({ ...proposal, rule: 'weekday' }));
  const good = JSON.parse(command(0, 'preview', 'policy.json', file));
  expect(good.diff).toEqual({ field: 'rule', before: 'fallback', after: 'weekday' });
  command(2, 'accept', 'policy.json', file, wrong.reviewId, 'stale.json');
  command(2, 'accept', 'policy.json', file, good.reviewId, 'policy.json');
  command(0, 'accept', 'policy.json', file, good.reviewId, 'next.json');
  expect(JSON.parse(read('next.json'))).toEqual({ ...JSON.parse(base), rule: 'weekday' });
  expect(read('policy.json')).toBe(base);
  expect(JSON.parse(command(0, 'check', 'next.json')).replayed).toBe(185);
  writeFileSync(join(dir, 'policy.json'), base.replace('manual-only', 'changed'));
  command(2, 'accept', 'policy.json', file, good.reviewId, 'again.json');
  expect(readdirSync(dir).sort()).toEqual(['next.json', 'packet', 'policy.json']);
});
