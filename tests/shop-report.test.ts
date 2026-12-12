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
