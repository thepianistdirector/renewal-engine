import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Receipt } from './settlement.js';

const expectedHash = 'd2b6b1162b126dd1785eb2a032153b37f06154b6126eed0f5bf16a4aeeeb610b';
export type Row = { id: string; receipt: Receipt };
export type Batch = { python: string; receipts: Row[] };

export function batchSource() {
  const source = readFileSync(new URL('../../fixtures/shop/settle.py', import.meta.url), 'utf8');
  if (createHash('sha256').update(source).digest('hex') !== expectedHash) {
    throw new Error('Unrecognized Python fixture');
  }
  return source;
}

// Only the bundled and verified source goes to stdin. A layout refusal has a distinct exit code.
export function runBatch(dir: string): Batch | null {
  const child = spawnSync('python3', ['-I', '-S', '-B', '-'], {
    input: batchSource(), cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH },
    timeout: 5000, maxBuffer: 512 * 1024,
  });
  if (child.status === 42) return null;
  if (child.status !== 0) throw new Error('Python 3 batch unavailable, failed or timed out');
  return JSON.parse(child.stdout) as Batch;
}
