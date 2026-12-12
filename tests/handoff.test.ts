import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { expect, it, vi } from 'vitest';
import { localFiles } from '../src/shop/files.js';
import * as settlement from '../src/shop/settlement.js';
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

it('can reopen an accepted policy at the UTF-8 byte limit', ({ onTestFinished }) => {
  const dir = mkdtempSync(join(tmpdir(), 'bounded-'));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  const space = 65536 - Buffer.byteLength(JSON.stringify(newPolicy()));
  const note = 'é'.repeat(Math.floor(space / 2)) + 'x'.repeat(space % 2);
  const policy = JSON.stringify({ ...newPolicy(), note });
  expect(Buffer.byteLength(policy)).toBe(65536);
  const proposal = { ...packet(policy, selected).proposal, rule: 'weekday' };
  const review = preview(policy, proposal);
  writeFileSync(join(dir, 'base'), policy);
  writeFileSync(join(dir, 'reply'), JSON.stringify(proposal));
  const cli = (...args: string[]) => spawnSync(process.execPath, [join(process.cwd(), 'dist/shop.js'), ...args],
    { cwd: dir, encoding: 'utf8', timeout: 5000 });
  expect(cli('accept', 'base', 'reply', review.reviewId, 'next').status).toBe(0);
  const result = cli('check', 'next');
  expect(result.status, result.stderr).toBe(0);
  expect(JSON.parse(readFileSync(join(dir, 'next'), 'utf8')).note).toBe(note);
});

it.skipIf(process.platform === 'win32')('refuses a pipe without waiting for a writer', ({ onTestFinished }) => {
  const dir = mkdtempSync(join(tmpdir(), 'pipe-'));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  const path = join(dir, 'policy');
  expect(spawnSync('mkfifo', [path]).status).toBe(0);
  const run = spawnSync(process.execPath, ['dist/shop.js', 'check', path], { timeout: 1500 });
  expect(run.status).toBe(2);
});

it('refuses option-like destinations before creating a policy, packet or correction', ({ onTestFinished }) => {
  const dir = mkdtempSync(join(tmpdir(), 'options-'));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  const proposal = { ...packet(base, selected).proposal, rule: 'weekday' };
  const { reviewId } = preview(base, proposal);
  writeFileSync(join(dir, 'base'), base);
  writeFileSync(join(dir, 'reply'), JSON.stringify(proposal));
  const cli = (...args: string[]) => spawnSync(process.execPath, [join(process.cwd(), 'dist/shop.js'), ...args],
    { cwd: dir, encoding: 'utf8', timeout: 5000 }).status;
  expect([cli('init', '--help'), cli('export', 'base', '--json', ...selected),
    cli('accept', 'base', 'reply', reviewId, '-o')]).toEqual([2, 2, 2]);
  expect(readdirSync(dir).sort()).toEqual(['base', 'reply']);
  expect(cli('init', './-policy')).toBe(0);
});

it('keeps an inconclusive full-season preview distinct from a regression on preview and accept', ({ onTestFinished }) => {
  const dir = mkdtempSync(join(tmpdir(), 'inconclusive-'));
  onTestFinished(() => { vi.restoreAllMocks(); rmSync(dir, { recursive: true }); });
  const file = join(dir, 'policy');
  const proposal = join(dir, 'proposal');
  const reply = { ...packet(base, selected).proposal, rule: 'weekday' };
  writeFileSync(file, base);
  writeFileSync(proposal, JSON.stringify(reply));
  const full = settlement.compare('weekday');
  expect(full.cases).toBe(185);
  vi.spyOn(settlement, 'compare').mockReturnValue({ ...full, decision: 'inconclusive', control: full.control.slice(0, 1) });
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const { reviewId } = preview(base, reply);
  expect([localFiles(['preview', file, proposal]),
    localFiles(['accept', file, proposal, reviewId, join(dir, 'new')])]).toEqual([2, 2]);
  expect(readdirSync(dir).sort()).toEqual(['policy', 'proposal']);
  expect(readFileSync(file, 'utf8')).toBe(base);
});
