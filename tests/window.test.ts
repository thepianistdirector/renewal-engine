import { vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { rehearse } from '../src/shop/checkpoint.js';
import { it, expect } from 'vitest';
import { compatibilityWindow, safeOrder } from '../src/shop/window.js';

it('derives ordering from observed compatibility and refuses to cross a broken bridge', () => {
  const report = compatibilityWindow();
  expect(report.matrix).toHaveLength(9);
  expect(report.matrix.filter(x => x.matched === 185)).toHaveLength(5);
  expect(report.order).toEqual([
    'tab + old', 'tab + dual', 'mixed + dual', 'json + dual', 'json + new',
  ]);
  expect(report.matrix.find(x => x.feed === 'mixed' && x.reader === 'new')?.failure).toBe('unsupported layout');
  expect(report.matrix.find(x => x.feed === 'json' && x.reader === 'old')?.failure).toBe('unsupported layout');
  expect(safeOrder(report.matrix.filter(x => x.feed !== 'mixed'))).toEqual([]);
  expect(safeOrder(report.matrix.map(x => x.feed === 'mixed' ? { ...x, matched: 184 } : x))).toEqual([]);
});

const trace = vi.hoisted(() => ({ inject: false, inputs: [] as string[], copies: false }));
vi.mock('node:child_process', async importOriginal => {
  const real = await importOriginal<typeof import('node:child_process')>();
  return { ...real, spawnSync(command: string, args: string[], options: { cwd: string; input: string }) {
    const dir = options.cwd;
    trace.inputs.push(createHash('sha256').update(options.input).digest('hex'));
    if (existsSync(join(dir, 'settle.py'))) trace.copies = true;
    const child = real.spawnSync(command, args, options);
    if (trace.inject && child.status === 0) {
      const lines = readFileSync(join(dir, 'sales'), 'utf8').split('\n');
      const index = lines.findIndex(line => line.startsWith('{') && line.includes('2024-03-29/trade'));
      if (index >= 0 && lines.some(line => line.includes('\t'))) {
        const output = JSON.parse(child.stdout.toString());
        output.receipts[index].receipt.paid++;
        return { ...child, stdout: JSON.stringify(output) };
      }
    }
    return child;
  } };
});

it('binds evidence to verified stdin without a stray script copy', () => {
  trace.inputs.length = 0;
  trace.copies = false;
  const report = rehearse('weekday');
  expect(new Set(trace.inputs)).toEqual(new Set([report.after.script]));
  expect(trace.copies).toBe(false);
});

it('blocks a dual reader that mispays a closing trade only in mixed JSON traffic', () => {
  trace.inject = true;
  try {
    const report = compatibilityWindow();
    expect(report.order).toEqual([]);
    expect(report.matrix.find(c => c.feed === 'mixed' && c.reader === 'dual')?.matched).toBe(184);
  } finally { trace.inject = false; }
});
