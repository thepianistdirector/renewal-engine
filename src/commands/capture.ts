import { openSync, closeSync, writeFileSync, fstatSync, lstatSync, unlinkSync } from 'node:fs';
import type { CliResult } from '../cli.js';
import { checkOrigin, replaySuite } from '../harness/replay.js';
import { loadSuite } from '../harness/suite.js';

function usage(message: string): CliResult {
  return { exitCode: 2, stdout: '', stderr: message + '\n' };
}

export async function capture(args: string[]): Promise<CliResult> {
  const options = new Map<string, string>();
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i]!;
    const value = args[i + 1];
    if (!['--url', '--suite', '--out'].includes(name) || options.has(name) || !value || value.startsWith('-')) {
      return usage('Unknown, repeated or incomplete option: ' + name);
    }
    options.set(name, value);
  }
  const url = options.get('--url');
  const file = options.get('--suite');
  if (!url || !file) return usage('capture requires --suite and --url');
  try {
    checkOrigin(url);
  } catch {
    return usage('Use http://127.0.0.1:<port> for a disposable local app');
  }
  let suite;
  try {
    suite = loadSuite(file);
  } catch (e) {
    if (e instanceof Error && !('code' in e)) return usage('Invalid suite: ' + e.message);
    return usage('Could not read suite file');
  }
  const output = options.get('--out');
  let fd: number | undefined;
  try {
    if (output) fd = openSync(output, 'wx', 0o600);
  } catch {
    return usage('Could not create report. Use a new writable path.');
  }

  let stdout = '';
  try {
    const results = await replaySuite(url, suite);
    stdout = results.map(({ id, mismatches }) => mismatches.length
      ? 'FAIL ' + id + ' ' + mismatches.map(m => m.field).join(', ')
      : 'PASS ' + id).join('\n') + '\n';
    if (fd !== undefined) writeFileSync(fd, JSON.stringify(results, null, 2) + '\n');
    return { exitCode: results.some(r => r.mismatches.length) ? 1 : 0, stdout, stderr: '' };
  } catch {
    if (output && fd !== undefined) {
      try {
        const reserved = fstatSync(fd, { bigint: true });
        const current = lstatSync(output, { bigint: true });
        if (current.size === 0n && current.ino === reserved.ino && current.dev === reserved.dev) {
          unlinkSync(output);
        }
      } catch {
        // Preserve the original error if the path disappeared or cleanup failed.
      }
    }
    return { ...usage(stdout ? 'Replay finished but the report is incomplete.' : 'Replay failed.'), stdout };
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}
