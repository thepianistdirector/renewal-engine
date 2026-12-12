import { expect, it } from 'vitest';
import { normalize } from '../src/harness/normalizers.js';
import type { Observation, Rule } from '../src/harness/suite.js';

const response: Observation = {
  status: 301, headers: { 'X-Request': 'ab12', Authorization: 'private-value' },
  bodyType: 'json', body: { at: '2026-12-11T01:02:03.000Z', nested: ['private-value'] },
};
const rules: Rule[] = [
  { kind: 'iso', field: 'at' }, { kind: 'header', header: 'x-request', pattern: 'hex' },
  { kind: 'secret', header: 'authorization' },
];

it('cleans named values, redacts echoes and leaves the source alone', () => {
  const result = normalize(response, rules);
  expect(result).toEqual({ status: 301, headers: { 'x-request': '<hex>', authorization: '<redacted>' },
    bodyType: 'json', body: { at: '<iso>', nested: ['<redacted>'] } });
  expect(JSON.stringify(result)).not.toContain('private-value');
  expect(response.headers.Authorization).toBe('private-value');
});

it('only replaces the port of a loopback address', () => {
  const text = { ...response, bodyType: 'text' as const, body: 'http://127.0.0.1:3210/a host:3000' };
  expect(normalize(text, [{ kind: 'port' }]).body).toBe('http://127.0.0.1:<port>/a host:3000');
  for (const body of ['host:3000', 'localhost:99999', 'other.localhost:3000']) {
    expect(() => normalize({ ...text, body }, [{ kind: 'port' }])).toThrow('port');
  }
});

it('fails closed without echoing input on bad or missing targets', () => {
  for (const rule of rules) {
    expect(() => normalize({ ...response, headers: {}, body: {} }, [rule])).toThrow(rule.kind);
  }
  expect(() => normalize({ ...response, body: { at: '2026-02-31T00:00:00.000Z' } }, [rules[0]!])).toThrow('iso');
  expect(() => normalize({ ...response, headers: { 'x-request': 'zz12' } }, [rules[1]!])).toThrow('header');
  expect(() => normalize({ ...response, headers: { authorization: '' } }, [rules[2]!])).toThrow('secret');
});

it('validates dates and refuses to expose echoed secret keys', () => {
  const date: Rule = { kind: 'header', header: 'date', pattern: 'http-date' };
  const headers = { date: 'Fri, 11 Dec 2026 00:00:00 GMT' };
  expect(normalize({ ...response, headers }, [date]).headers.date).toBe('<http-date>');
  expect(() => normalize(response, [date])).toThrow('header');
  expect(() => normalize({ ...response, body: { 'private-value': true } }, [rules[2]!]))
    .toThrow(/^Missing or malformed secret target$/);
});

it('scrubs longer echoes before their prefixes without changing metadata', () => {
  const secrets: Rule[] = [{ kind: 'secret', header: 'x-a' }, { kind: 'secret', header: 'x-b' }];
  const input = { ...response, headers: { 'x-a': 'abc', 'x-b': 'abcdef', echo: 'abcdef' }, body: ['abcdef', 'abc'] };
  const result = normalize(input, secrets);
  expect(result.body).toEqual(['<redacted>', '<redacted>']);
  expect(result.headers.echo).toBe('<redacted>');
});

it('rejects a secret that collides with the body type', () => {
  expect(() => normalize({ ...response, headers: { x: 'json' } }, [{ kind: 'secret', header: 'x' }]))
    .toThrow('secret');
});

it('preserves host-like path text alongside a genuine dynamic port', () => {
  const clean = (port: number) => normalize({ ...response, bodyType: 'text',
    body: 'https://example.org/assets/localhost:' + port + '/logo http://localhost:3000/a 127.0.0.1:88',
  }, [{ kind: 'port' }]).body;
  expect(clean(1234)).not.toBe(clean(5678));
  expect(clean(1234)).toBe('https://example.org/assets/localhost:1234/logo http://localhost:<port>/a 127.0.0.1:<port>');
});

it('masks the union of overlapping echoes in headers and values', () => {
  const headers = { a: 'abcd', b: 'cdef', echo: 'abcdef!' };
  const result = normalize({ ...response, headers, body: ['abcdef!', 'cdef', 'abcd'] },
    [{ kind: 'secret', header: 'b' }, { kind: 'secret', header: 'a' }]);
  expect(result.headers.echo).toBe('<redacted>!');
  expect(result.body).toEqual(['<redacted>!', '<redacted>', '<redacted>']);
});

it('recognizes a quoted loopback URL without masking a port in a path', () => {
  const body = '<a href="http://127.0.0.1:41234/">/localhost:41234</a>';
  expect(normalize({ ...response, bodyType: 'text', body }, [{ kind: 'port' }]).body)
    .toBe('<a href="http://127.0.0.1:<port>/">/localhost:41234</a>');
});

it('keeps nested URL text literal while cleaning a quoted loopback authority', () => {
  const clean = (port: number) => normalize({ ...response, bodyType: 'text',
    body: 'https://example.org/assets/key=http://localhost:' + port + '/logo <a href="http://127.0.0.1:4321/">',
  }, [{ kind: 'port' }]).body;
  expect(clean(1234)).not.toBe(clean(5678));
  expect(clean(1234)).toBe('https://example.org/assets/key=http://localhost:1234/logo <a href="http://127.0.0.1:<port>/">');
  for (const prefix of ['assets/key=', 'assets/(', 'assets/\'']) {
    const body = 'https://example.org/' + prefix + 'http://localhost:1234/logo';
    expect(() => normalize({ ...response, bodyType: 'text', body }, [{ kind: 'port' }])).toThrow('port');
  }
});
