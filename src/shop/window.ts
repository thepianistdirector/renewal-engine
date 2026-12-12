import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { runBatch } from './batch.js';
import { observe, season } from './settlement.js';

const feeds = ['tab', 'mixed', 'json'] as const;
const readers = ['old', 'dual', 'new'] as const;
export interface Cell {
  feed: typeof feeds[number];
  reader: typeof readers[number];
  matched: number;
  failure: string | null;
}

/** Advance one component at a time. Mixed traffic is a mandatory transition. */
export function safeOrder(matrix: readonly Cell[]): string[] {
  const count = season().length;
  function path(i: number, j: number): string[] {
    const feed = feeds[i];
    const reader = readers[j];
    if (!feed || !reader) return [];
    const cells = matrix.filter(cell => cell.feed === feed && cell.reader === reader);
    if (cells.length !== 1 || cells[0]!.matched !== count || cells[0]!.failure !== null) return [];
    const label = feed + ' + ' + reader;
    if (i === feeds.length - 1 && j === readers.length - 1) return [label];
    for (const [di, dj] of [[1, 0], [0, 1]] as const) {
      const next = path(i + di, j + dj);
      if (next.length) return [label, ...next];
    }
    return [];
  }
  return path(0, 0);
}

export function compatibilityWindow() {
  const dir = mkdtempSync(join(tmpdir(), 'shop-window-'));
  const sales = season();
  const expected = sales.map(s => ({ id: s.id, receipt: observe(s, 'legacy') }));
  const matrix: Cell[] = [];
  try {
    for (const feed of feeds) {
      for (const reader of readers) {
        const input = { old: 'tab/1', dual: 'dual', new: 'jsonl/2' }[reader];
        writeFileSync(join(dir, 'config'), JSON.stringify({ input, policy: 'weekday' }));
        const cell: Cell = { feed, reader, matched: sales.length, failure: null };
        // Replay opposite parities so every transaction crosses the mixed boundary both ways.
        for (const parity of feed === 'mixed' ? [0, 1] : [0]) {
          const text = sales.map((s, i) => (feed === 'tab' || (feed === 'mixed' && i % 2 === parity))
            ? [s.id, s.date, s.channel, s.cents].join('\t') : JSON.stringify(s)).join('\n');
          writeFileSync(join(dir, 'sales'), text);
          const batch = runBatch(dir);
          const count = batch?.receipts.filter((r, i) => isDeepStrictEqual(r, expected[i])).length ?? 0;
          cell.matched = Math.min(cell.matched, count);
          if (!batch) cell.failure = 'unsupported layout';
          else if (!isDeepStrictEqual(batch.receipts, expected)) cell.failure = 'receipt mismatch';
        }
        matrix.push(cell);
      }
    }
  } finally {
    rmSync(dir, { recursive: true });
  }
  const order = safeOrder(matrix);
  return {
    fixture: 'shop/1', matrix, order, decision: order.length ? 'path found' : 'blocked',
    guard: 'Keep the dual reader until pending tab records drain. Restore dual support before reverting the feed.',
    limits: ['synthetic feed', 'no live queue', 'no repository access or deployment'],
  };
}
