import { readFileSync } from 'node:fs';
import { expect, it, onTestFinished } from 'vitest';
import { loadSuite, parseSuite, parseJsonText } from '../src/harness/suite.js';

const sample = {
  id: 'redirect', description: 'Permanent', method: 'GET', path: '/legacy-redirect',
  expected: { status: 301, headers: { location: '/v2/items' }, bodyType: 'text', body: '' },
};
const suite = { schemaVersion: 1, recipeId: 'express-4-to-5', capturedFrom: 'express@4.21.2', cases: [sample] };

it('loads the documented suite from a file', async ({ onTestFinished }) => {
  const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const dir = mkdtempSync(tmpdir() + '/suite-');
  onTestFinished(() => rmSync(dir, { recursive: true }));
  const example = readFileSync('docs/recordings.md', 'utf8').split('```json')[1]!.split('```')[0]!;
  writeFileSync(dir + '/example.json', example);
  expect(loadSuite(dir + '/example.json')).toEqual(JSON.parse(example));
  writeFileSync(dir + '/example.json', '{"private":');
  expect(() => loadSuite(dir + '/example.json')).toThrow(/^\$: invalid JSON$/);
  expect(parseSuite(suite)).toEqual(suite);
});

it.each([
  [{ schemaVersion: 2 }, 'schemaVersion'],
  [{ capturedFrom: 'express@^4.0.0' }, 'capturedFrom'],
  [{ cases: [] }, 'cases'],
  [{ cases: [sample, sample] }, 'cases[1].id'],
  [{ cases: [{ ...sample, path: '//outside' }] }, 'cases[0].path'],
  [{ cases: [{ ...sample, expected: {} }] }, 'cases[0].expected.status'],
  [{ cases: [{ ...sample, expected: { ...sample.expected, status: '301' } }] }, 'cases[0].expected.status'],
  [{ cases: [{ ...sample, normalizers: [{ kind: 'ignore' }] }] }, 'cases[0].normalizers[0].kind'],
  [{ cases: [{ ...sample, headers: { A: 'a', a: 'b' } }] }, 'cases[0].headers'],
])('rejects %j at %s', (patch, path) => {
  expect(() => parseSuite({ ...suite, ...patch })).toThrow(path);
});

it.each(["/search?q='x'", '/a/./b', '/x?', '/{id}'])('rejects a rewritten path %s at load', path => {
  expect(() => parseSuite({ ...suite, cases: [{ ...sample, path }] })).toThrow('cases[0].path');
});

it('rejects unsafe JSON integers before adjacent values can compare equal', () => {
  const expected = { ...sample.expected, bodyType: 'json', body: [{ id: 9007199254740992 }] };
  expect(() => parseSuite({ ...suite, cases: [{ ...sample, expected }] })).toThrow('cases[0].expected.body');
});

it.each(['1.0000000000000001', '1e-400', '0.10000000000000001', 'invalid byte', 'BOM'])(
  'refuses lossy recording input: %s', async token => {
    const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const dir = mkdtempSync(tmpdir() + '/suite-');
    onTestFinished(() => rmSync(dir, { recursive: true }));
    const expected = { ...sample.expected, bodyType: 'json', body: ['MARK'] };
    const raw = JSON.stringify({ ...suite, cases: [{ ...sample, expected }] });
    const file = dir + '/recording';
    writeFileSync(file, raw.replace('"MARK"', '1.00e-1'));
    expect(loadSuite(file).cases[0]!.expected.body).toEqual([0.1]);
    const bytes = Buffer.from(token === 'BOM' ? '\uFEFF' + raw
      : token === 'invalid byte' ? raw : raw.replace('"MARK"', token));
    if (token === 'invalid byte') bytes[bytes.indexOf('MARK')] = 255;
    writeFileSync(file, bytes);
    expect(() => loadSuite(file)).toThrow(/invalid JSON/);
  });

it('uses one JSON zero in nested values without accepting underflow', () => {
  expect(parseJsonText('{"n":[-0,0,-0.00,-0e15]}')).toStrictEqual({ n: [0, 0, 0, 0] });
  expect(() => parseJsonText('[-1e-400]')).toThrow();
});
