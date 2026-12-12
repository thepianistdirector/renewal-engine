import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { limits, observe, reconcile, season, type Receipt } from './settlement.js';

const scriptHash = 'b9245cb8cd895e3686bf38ed51a9d2c5882e75b8e2f78558370530e6ec78fc32';
const hash = (data: string) => createHash('sha256').update(data).digest('hex');
export type Mode = 'calendar' | 'weekday' | 'interrupt';
type Policy = 'book' | 'none' | Exclude<Mode, 'interrupt'>;
type Row = { id: string; receipt: Receipt };
type Batch = { python: string; receipts: Row[] };
type Entry = { key: string; cents: number };

function postings(rows: Row[]): Entry[] {
  return rows.flatMap(({ id, receipt }) =>
    receipt.postings.map(p => ({ key: id + '/' + p.account, cents: p.cents })));
}

function inspectJournal(expected: Entry[], actual: Entry[]) {
  const keys = new Set(actual.map(p => p.key));
  const duplicate = actual.length - keys.size;
  const missing = expected.filter(p => !keys.has(p.key)).length;
  if (missing || duplicate || !isDeepStrictEqual(expected, actual)) throw new Error('Journal did not reconcile');
  return { missing, duplicate };
}

function encode(rows: Entry[], layout: 1 | 2) {
  return rows.map(row => layout === 1 ? row.key + '\t' + row.cents : JSON.stringify(row)).join('\n');
}

function decode(text: string, layout: 1 | 2): Entry[] {
  return text.split('\n').map(line => {
    if (layout === 2) return JSON.parse(line) as Entry;
    const [key, cents] = line.split('\t');
    if (!key || !cents) throw new Error('Bad legacy journal');
    return { key, cents: Number(cents) };
  });
}

export function rehearse(mode: Mode) {
  if (!['calendar', 'weekday', 'interrupt'].includes(mode)) throw new Error('Unsupported rehearsal');
  const script = readFileSync(new URL('../../fixtures/shop/settle.py', import.meta.url), 'utf8');
  if (hash(script) !== scriptHash) throw new Error('Unrecognized Python fixture');
  const dir = mkdtempSync(join(tmpdir(), 'renewal-shop-'));
  const read = (file: string) => readFileSync(join(dir, file), 'utf8');
  const save = (file: string, data: string) => writeFileSync(join(dir, file), data);
  const sales = season();
  const expected = sales.map(s => ({ id: s.id, receipt: observe(s, 'legacy') }));
  const entries = postings(expected);

  function run(): Batch {
    const child = spawnSync('python3', ['-I', '-S', '-B', 'settle.py'], {
      cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH }, timeout: 5000, maxBuffer: 512 * 1024,
    });
    if (child.status !== 0) throw new Error('Python 3 batch unavailable, failed or timed out');
    const batch: Batch = JSON.parse(child.stdout);
    if (!isDeepStrictEqual(batch.receipts.map(r => r.id), expected.map(r => r.id))) {
      throw new Error('Missing, reordered or duplicate receipt');
    }
    return batch;
  }

  function configure(input: 'tab/1' | 'jsonl/2', policy: Policy) {
    save('config', JSON.stringify({ input, policy }));
  }

  function differences(batch: Batch) {
    return batch.receipts.flatMap(({ id, receipt }, i) => reconcile(id, expected[i]!.receipt, receipt));
  }

  function hashes(hasBook: boolean) {
    // Check the directory entry itself, including dangling links, before
    // reporting an independent result. Any other lookup error must propagate.
    if (!hasBook && lstatSync(join(dir, 'book'), { throwIfNoEntry: false })) {
      throw new Error('Closing book reappeared');
    }
    return {
      input: hash(read('sales')), config: hash(read('config')), journal: hash(read('journal')),
      book: hasBook ? hash(read('book')) : null, script: hash(read('settle.py')),
    };
  }

  try {
    save('settle.py', script);
    save('book', '2024-01-31\n2024-02-29\n2024-03-29\n');
    save('sales', sales.map(s => [s.id, s.date, s.channel, s.cents].join('\t')).join('\n'));
    configure('tab/1', 'book');
    const baseline = run();
    if (differences(baseline).length) throw new Error('Legacy baseline mismatch');
    save('journal', encode(postings(baseline.receipts), 1));
    const original = hashes(true);

    // Step one migrates the actual tab input. The batch can read either format.
    const converted = read('sales').split('\n').map(line => {
      const [id, date, channel, amount] = line.split('\t');
      return JSON.stringify({ id, date, channel, cents: Number(amount) });
    }).join('\n');
    save('sales', converted);
    configure('jsonl/2', 'book');
    if (differences(run()).length) throw new Error('Step one mismatch');
    const checkpoint = hashes(true);
    const snapshot = { config: read('config'), journal: read('journal'), book: read('book') };
    const restore = () => {
      for (const [name, bytes] of Object.entries(snapshot)) save(name, bytes);
      if (!isDeepStrictEqual(hashes(true), checkpoint)) throw new Error('Checkpoint hash mismatch');
    };

    // Step two has no book file. Re-encode only the existing journal, never append on replay.
    const partialRows = mode === 'interrupt' ? 17 : 0;
    let diffs: ReturnType<typeof differences> = [];
    let probes: string[] = [];
    function verify(independent: boolean) {
      const replay = run();
      if (differences(replay).length) throw new Error('Final replay mismatch');
      const check = inspectJournal(entries, decode(read('journal'), independent ? 2 : 1));
      const after = hashes(!independent);
      if (after.input !== checkpoint.input) throw new Error('Lost first upgrade');
      if (!independent && !isDeepStrictEqual(after, checkpoint)) throw new Error('Recovery replay changed files');
      return { replay, check, after };
    }

    let verified: ReturnType<typeof verify> | undefined;
    let committed = false;
    try {
      unlinkSync(join(dir, 'book'));
      const journal = decode(read('journal'), 1);
      save('journal', encode(partialRows ? journal.slice(0, partialRows) : journal, 2));
      if (partialRows) {
        if (decode(read('journal'), 2).length !== partialRows) throw new Error('Interruption not exercised');
      } else {
        configure('jsonl/2', 'none');
        probes = [...new Set(differences(run()).filter(d => d.field === 'paid').map(d => d.id))];
        if (!isDeepStrictEqual(probes, ['2024-01-31/trade', '2024-02-29/trade', '2024-03-29/trade'])) {
          throw new Error('Missing-hold control failed');
        }
        configure('jsonl/2', mode === 'calendar' ? 'calendar' : 'weekday');
        const candidate = run();
        diffs = differences(candidate);
        if (!diffs.length) {
          inspectJournal(postings(candidate.receipts), decode(read('journal'), 2));
          verified = verify(true);
          committed = true;
        }
      }
    } finally {
      if (!committed) {
        restore();
        // A one-off batch failure still requires recovery evidence before it propagates.
        verified = verify(false);
      }
    }
    if (!verified) throw new Error('Missing final verification');
    const { replay, check, after } = verified;
    return {
      fixture: 'shop/1', mode, runtime: { python: replay.python, node: process.version },
      decision: committed ? 'matched' : partialRows ? 'interrupted' : 'blocked',
      active: { input: 'jsonl/2', settlement: committed ? 'independent/2' : 'book/1' },
      stoppedAt: committed ? null : 2, original, checkpoint, after, probes,
      partialRows, differences: diffs, replayed: replay.receipts.length, postings: check,
      limits: [...limits, 'hard crashes', 'multi-repository deployment'],
    };
  } finally {
    rmSync(dir, { recursive: true });
  }
}
