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
  expect(result[1]!.mismatches.map(m => m.field)).toEqual(['status', 'headers.location', 'normalization']);
  expect(JSON.stringify(result)).not.toContain('private-value');
});

async function observe(headers: Record<string, string | string[]>, body: string, item: RecordedCase, status = 200) {
  const server = createServer((_, res) => { res.writeHead(status, headers); res.end(body); }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const origin = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
    const [result] = await replaySuite(origin, { ...suite, cases: [item] });
    return result!.mismatches;
  } finally { server.closeAllConnections(); server.close(); }
}

it('refuses repeated selected cookies even if the last value matches', async () => {
  const item = { ...sample, expected: { ...sample.expected, status: 200, headers: { 'Set-Cookie': 'b=2' }, body: {} } };
  expect(await observe({ 'Set-Cookie': 'b=2' }, '{}', item)).toEqual([]);
  for (const cookie of ['a=1', 'a=changed']) {
    expect(await observe({ 'Set-Cookie': [cookie, 'b=2'] }, '{}', item))
      .toMatchObject([{ field: 'headers.set-cookie', actual: 'failed' }]);
  }
});

it('refuses unsafe response integers even when already rounded in a programmatic suite', async () => {
  const item = { ...sample, expected: { ...sample.expected, status: 200, headers: {}, body: { id: 9007199254740992 } } };
  expect(await observe({}, '{"id":9007199254740993}', item)).toMatchObject([{ field: 'body', actual: 'failed' }]);
});

it('keeps known status and headers on decoding or normalization failure', async () => {
  const item = { ...sample, expected: { ...sample.expected, status: 200 } };
  const headers = { Location: '/oops' };
  expect(await observe(headers, '<html>', item, 500)).toMatchObject([
    { field: 'status', actual: 500 }, { field: 'headers.location', actual: '/oops' }, { field: 'body', actual: 'failed' },
  ]);
  const hidden = await observe(headers, '{}', { ...item, normalizers: [{ kind: 'secret', header: 'x-token' }] }, 500);
  expect(hidden).toMatchObject([{ field: 'status', actual: 500 },
    { field: 'headers.location', actual: '<hidden>' }, { field: 'normalization' }]);
  expect(JSON.stringify(hidden)).not.toContain('oops');
});

it.each([['1.0000000000000001', 1], ['1e-400', 0]] as const)(
  'refuses a response number rounded from %s', async (raw, amount) => {
    const item = { ...sample, expected: { ...sample.expected, status: 200, headers: {}, body: { amount } } };
    expect(await observe({}, '{"amount":' + raw + '}', item))
      .toMatchObject([{ field: 'body', incomplete: true }]);
  });

it('preserves a leading BOM in text and refuses it in JSON', async () => {
  const expected = { ...sample.expected, status: 200, headers: {}, body: 'same', bodyType: 'text' as const };
  expect(await observe({}, '\uFEFFsame', { ...sample, expected })).toMatchObject([{ field: 'body', actual: '\uFEFFsame' }]);
  expect(await observe({}, '\uFEFF{}', { ...sample, expected: { ...expected, bodyType: 'json', body: {} } }))
    .toMatchObject([{ field: 'body', incomplete: true }]);
});

it('normalizes a secret echo before reporting a partial observation', async () => {
  const headers = { 'x-token': 'sensitive-token', 'x-echo': 'sensitive-token' };
  const result = await observe(headers, '{', { ...sample,
    normalizers: [{ kind: 'secret', header: 'x-token' }],
    expected: { ...sample.expected, headers: { 'x-echo': '<redacted>' } },
  }, 500);
  expect(result.map(m => m.field)).toEqual(['status', 'body']);
  expect(JSON.stringify(result)).not.toContain('sensitive-token');
});

it('reports changed path digits alongside a genuine dynamic loopback authority', async () => {
  const body = (path: string, port: string) =>
    'https://example.org/assets/key=http://localhost:' + path + '/logo "http://localhost:' + port + '/"';
  const item: RecordedCase = { ...sample, normalizers: [{ kind: 'port' }],
    expected: { status: 200, headers: {}, bodyType: 'text', body: body('1234', '<port>') } };
  expect(await observe({}, body('1234', '7890'), item)).toEqual([]);
  expect(await observe({}, body('5678', '7890'), item)).toMatchObject([
    { field: 'body', expected: body('1234', '<port>'), actual: body('5678', '<port>') },
  ]);
});
