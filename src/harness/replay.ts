import { isDeepStrictEqual } from 'node:util';
import { normalize } from './normalizers.js';
import type { Observation, RecordedCase, Suite } from './suite.js';

export interface Mismatch {
  field: string;
  expected: unknown;
  actual: unknown;
}

export interface CaseResult {
  id: string;
  mismatches: Mismatch[];
}

export function checkOrigin(url: string) {
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/?$/.test(url) || Number(url.split(':')[2]!.replace('/', '')) > 65535) {
    throw new Error('Use http://127.0.0.1:<port> for a disposable local app');
  }
}

function compare(item: RecordedCase, actual: Observation) {
  const expected = item.expected;
  const mismatches: Mismatch[] = [];
  const sensitive = item.normalizers?.some(rule => rule.kind === 'secret');
  function check(field: string, left: unknown, right: unknown) {
    if (isDeepStrictEqual(left, right)) return;
    // Never serialize the payload of a sensitive case, even on a mismatch.
    const hide = sensitive && field !== 'status';
    mismatches.push({ field, expected: hide ? '<hidden>' : left, actual: hide ? '<hidden>' : right });
  }
  check('status', expected.status, actual.status);
  for (const [key, value] of Object.entries(expected.headers)) {
    const name = key.toLowerCase();
    check('headers.' + name, value, actual.headers[name] ?? null);
  }
  check('body', expected.body, actual.body);
  return mismatches;
}

async function request(origin: string, item: RecordedCase, timeoutMs: number): Promise<Mismatch[]> {
  const signal = AbortSignal.timeout(timeoutMs);
  let stage = 'request';
  try {
    const url = new URL(item.path, origin);
    if (url.origin !== origin || url.pathname + url.search !== item.path) throw new Error();
    if (Object.keys(item.headers ?? {}).some(k => /^(host|connection|transfer-encoding|content-length)$/i.test(k))) {
      throw new Error();
    }
    const response = await fetch(url, {
      method: item.method, headers: item.headers ?? {}, body: item.body ?? null,
      redirect: 'manual', signal,
    });
    stage = 'body';
    const chunks: Buffer[] = [];
    let size = 0;
    if (response.body) {
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > 1024 * 1024) throw new Error();
        chunks.push(Buffer.from(chunk));
      }
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
    const bodyType = item.expected.bodyType;
    const body: unknown = bodyType === 'json' ? JSON.parse(text) : text;
    stage = 'normalization';
    const actual = normalize({
      status: response.status, headers: Object.fromEntries(response.headers.entries()), bodyType, body,
    }, item.normalizers ?? []);
    return compare(item, actual);
  } catch {
    return [{ field: signal.aborted ? 'timeout' : stage, expected: 'completed', actual: 'failed' }];
  }
}

export async function replaySuite(baseUrl: string, suite: Suite, timeoutMs = 3000): Promise<CaseResult[]> {
  checkOrigin(baseUrl);
  const origin = new URL(baseUrl).origin;
  const results: CaseResult[] = [];
  for (const item of suite.cases) {
    results.push({ id: item.id, mismatches: await request(origin, item, timeoutMs) });
  }
  return results;
}
