import { closeSync, fstatSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rehearse } from './checkpoint.js';
import { newPolicy, packet, preview, readPolicy } from './handoff.js';

function read(file: string) {
  const fd = openSync(file, 'r');
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > 65536) throw new Error('Expected a small JSON file');
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(fd));
  } finally {
    closeSync(fd);
  }
}

function create(file: string, data: unknown) {
  const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n';
  writeFileSync(file, text, { flag: 'wx', mode: 0o600 });
}

export function localFiles([op, file, target, ...args]: string[]): number {
  if (!file) throw new Error('Missing policy');
  if (op === 'init' && target === undefined) {
    create(file, newPolicy());
    return 0;
  }
  const input = read(file);
  if (op === 'export' && target) {
    const bundle = packet(input, args);
    mkdirSync(target, { mode: 0o700 });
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
    if (review.decision !== 'matched') return 1;
    if (op === 'accept') {
      if (args[0] !== review.reviewId || read(file) !== input || read(target) !== reply) {
        throw new Error('Review changed. Preview again.');
      }
      create(args[1]!, { ...readPolicy(input), rule: review.diff.after });
    }
    return 0;
  }
  throw new Error('Invalid local command');
}
