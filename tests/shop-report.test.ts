import { vi } from 'vitest';
import { existsSync } from 'node:fs';
import { it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

it('creates a standalone review with real amounts, receipts and checkpoint evidence', ({ onTestFinished }) => {
  const dir = mkdtempSync(join(tmpdir(), 'shop-report-'));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  const file = join(dir, 'review.html');
  const report = () => spawnSync(process.execPath, ['dist/shop.js', 'report', file], { encoding: 'utf8' });
  const first = report();
  expect(first.status, first.stderr).toBe(0);
  const html = readFileSync(file, 'utf8');
  for (const finding of ['2024-03-29/trade', '2024-03-31/trade', '98.39', '100.89',
    '185 receipts', '17 rows', 'jsonl/2', 'book/1', 'independent/2', 'Unmeasured']) {
    expect(html).toContain(finding);
  }
  expect(html).not.toMatch(/<script|https?:\/\/|<iframe/i);
  expect(report().status).toBe(2);
  expect(readFileSync(file, 'utf8')).toEqual(html);
});

it('distinguishes both policies and escapes runtime text', async () => {
  const { reviewHtml } = await import('../src/shop/report.js');
  const html = reviewHtml();
  expect.soft(html).toContain('Fallback matches with the book connected');
  expect.soft(html).toContain('Calendar end misplaces 2 payouts with or without the book');
  expect.soft(html).toContain('16 transactions fail');
  expect(html).toContain('Python &lt;version&gt;&amp;');
  expect(html).not.toContain('<version>');
});

vi.mock('../src/shop/checkpoint.js', async importOriginal => {
  const real = await importOriginal<typeof import('../src/shop/checkpoint.js')>();
  return { ...real, rehearse(mode: Parameters<typeof real.rehearse>[0]) {
    const value = real.rehearse(mode);
    value.runtime.python = '<version>&';
    return value;
  } };
});

it('rejects flags in place of a report path', ({ onTestFinished }) => {
  const cwd = mkdtempSync(join(tmpdir(), 'shop-option-'));
  onTestFinished(() => rmSync(cwd, { recursive: true }));
  const run = spawnSync(process.execPath, [join(process.cwd(), 'dist/shop.js'), 'report', '--json'], { cwd });
  expect(run.status).toBe(2);
  expect(existsSync(join(cwd, '--json'))).toBe(false);
});
