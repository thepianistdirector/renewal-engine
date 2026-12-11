import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { expect, it } from 'vitest';
import { replaySuite } from '../src/harness/replay.js';
import type { RecordedCase, Suite } from '../src/harness/suite.js';

const sample: RecordedCase = {
  id: 'go', description: 'First response', method: 'GET', path: '/go',
  expected: { status: 301, headers: { location: '/next' }, bodyType: 'json', body: { a: 1, b: 2 } },
};
const suite: Suite = { schemaVersion: 1, recipeId: 'demo', capturedFrom: 'express@4.21.2', cases: [sample] };

it('preserves header and body checks even on a redirect and bounds a stalled body', async ({ onTestFinished }) => {
  const server = createServer((req, res) => {
    res.writeHead(301, { Location: '/next', 'X-Token': 'private-value' });
    if (req.url === '/stall') return res.write('{');
    res.end('{"b":2,"a":1}');
  }).listen(0, '127.0.0.1');
  onTestFinished(() => { server.closeAllConnections(); server.close(); });
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  const cases = [
    sample, ...[{ status: 302 }, { headers: { Location: '/wrong' } }, { body: { a: 2 } }]
      .map((patch, i) => ({ ...sample, id: String(i), expected: { ...sample.expected, ...patch } })),
    { ...sample, id: 'stall', path: '/stall' },
  ];
  const result = await replaySuite(url, { ...suite, cases }, 500);
  expect(result.map(r => r.mismatches.map(m => m.field))).toEqual([[], ['status'], ['headers.location'], ['body'], ['timeout']]);
  expect(JSON.stringify(result)).not.toContain('private-value');
});

it('fails closed on bad cleaners and hides payloads of sensitive cases', async ({ onTestFinished }) => {
  const server = createServer((_, res) => {
    res.setHeader('X-Token', 'private-value');
    res.end('{"value":"private-value"}');
  }).listen(0, '127.0.0.1');
  onTestFinished(() => { server.close(); });
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  const result = await replaySuite(url, { ...suite, cases: [
    { ...sample, normalizers: [{ kind: 'secret', header: 'x-token' }] },
    { ...sample, id: 'missing', normalizers: [{ kind: 'iso', field: 'stamp' }] },
  ] });
  expect(result[0]!.mismatches.find(m => m.field === 'body')?.actual).toBe('<hidden>');
  expect(result[1]!.mismatches[0]?.field).toBe('normalization');
  expect(JSON.stringify(result)).not.toContain('private-value');
});
