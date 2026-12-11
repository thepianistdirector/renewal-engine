import { writeFileSync } from 'node:fs';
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
  const results = await replaySuite(url, suite);
  const output = options.get('--out');
  if (output) {
    try {
      writeFileSync(output, JSON.stringify(results, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    } catch {
      return usage('Replay finished but could not create report. Use a new writable path.');
    }
  }
  const lines = results.map(({ id, mismatches }) => mismatches.length
    ? 'FAIL ' + id + ' ' + mismatches.map(m => m.field).join(', ')
    : 'PASS ' + id);
  return { exitCode: results.some(r => r.mismatches.length) ? 1 : 0, stdout: lines.join('\n') + '\n', stderr: '' };
}
