import { constants, closeSync, fstatSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rehearse } from './checkpoint.js';
import { newPolicy, packet, preview, readPolicy } from './handoff.js';

function read(file: string) {
  const fd = openSync(file, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > 65536) throw new Error('Expected a small JSON file');
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(fd));
  } finally {
    closeSync(fd);
  }
}

function destination(path: string) {
  if (path.startsWith('-')) throw new Error('Expected a destination path. Use ./ for names starting with a dash.');
  return path;
}

function create(file: string, data: unknown) {
  const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n';
  writeFileSync(file, text, { flag: 'wx', mode: 0o600 });
}

export function localFiles([op, file, target, ...args]: string[]): number {
  if (!file) throw new Error('Missing policy');
  if (op === 'init' && target === undefined) {
    create(destination(file), newPolicy());
    return 0;
  }
  const input = read(file);
  if (op === 'export' && target) {
    const bundle = packet(input, args);
    mkdirSync(destination(target), { mode: 0o700 });
    create(join(target, 'evidence.json'), bundle.evidence);
    create(join(target, 'proposal.json'), bundle.proposal);
    create(join(target, 'README.md'), bundle.guide);
    return 0;
  }
  if (op === 'check' && target === undefined) {
    const { rule } = readPolicy(input);
    if (rule !== 'weekday' && rule !== 'calendar') throw new Error('Choose a standalone closing policy');
    const report = rehearse(rule);
    console.log(JSON.stringify(report, null, 2));
    return report.decision === 'matched' ? 0 : 1;
  }
  if (target && ((op === 'preview' && !args.length) || (op === 'accept' && args.length === 2))) {
    const reply = read(target);
    const review = preview(input, JSON.parse(reply));
    console.log(JSON.stringify(review, null, 2));
    if (review.decision !== 'matched') return review.decision === 'blocked' ? 1 : 2;
    if (op === 'accept') {
      if (args[0] !== review.reviewId || read(file) !== input || read(target) !== reply) {
        throw new Error('Review changed. Preview again.');
      }
      // A compact input may already be at the reader's byte limit.
      const next = JSON.stringify({ ...readPolicy(input), rule: review.diff.after });
      if (Buffer.byteLength(next) > 65536) throw new Error('Reviewed policy exceeds the byte limit');
      create(destination(args[1]!), next);
    }
    return 0;
  }
  throw new Error('Invalid local command');
}
