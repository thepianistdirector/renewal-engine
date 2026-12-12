import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';
import { invoke } from '../src/shop/operations.js';

function session(messages: unknown[]) {
  const child = spawnSync(process.execPath, ['dist/shop-mcp.js'], {
    input: messages.map(m => typeof m === 'string' ? m : JSON.stringify(m)).join('\n') + '\n',
    encoding: 'utf8', timeout: 8000, maxBuffer: 1024 * 1024,
  });
  expect(child.status, child.stderr).toBe(0);
  return child.stdout.trim().split('\n').map(line => JSON.parse(line));
}
const start = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: {
    protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'fixture', version: '1' },
  } },
  { jsonrpc: '2.0', method: 'notifications/initialized' },
];
const call = (name: string, args: object) => ({
  jsonrpc: '2.0', id: name, method: 'tools/call', params: { name, arguments: args },
});

it('uses the same domain results over CLI, local calls and stdio without an account', () => {
  const cases = [
    ['estate.map', {}, ['map']],
    ['migration.window', {}, ['window']],
    ['migration.plan', { mode: 'winter' }, ['advise', 'winter']],
    ['behavior.compare', { rule: 'calendar' }, ['compare', 'calendar', '--json']],
    ['recovery.rehearse', { mode: 'interrupt' }, ['rehearse', 'interrupt']],
  ] as const;
  const [hello, list, ...answers] = session([
    ...start, { jsonrpc: '2.0', method: 'tools/list', id: 2 },
    ...cases.map(([name, args]) => call(name, args)),
  ]);
  expect(hello.result.protocolVersion).toBe('2025-06-18');
  expect(list.result.tools.map((t: { name: string }) => t.name)).toEqual(cases.map(x => x[0]));
  expect(answers).toHaveLength(cases.length);
  for (const [name, args, command] of cases) {
    const answer = answers.find(row => row.id === name);
    const expected = invoke(name, args);
    const cli = spawnSync(process.execPath, ['dist/shop.js', ...command], { encoding: 'utf8' });
    expect(JSON.parse(cli.stdout)).toEqual(expected);
    expect(answer.id).toBe(name);
    expect(answer.result.structuredContent).toEqual(expected);
    expect(JSON.parse(answer.result.content[0].text)).toEqual(expected);
  }
});

it('denies writes, arbitrary inputs and pre-initialization calls without echoing payloads', () => {
  const results = session([
    call('estate.map', {}), '{bad', ...start, call('accept', {}),
    call('estate.map', { path: 'private-value' }), call('behavior.compare', { rule: 'invalid' }),
    call('migration.plan', { mode: ['winter'] }), { jsonrpc: '2.0', id: 9, method: 'ping' },
  ]);
  expect(results.map(x => x.error?.code ?? 0)).toEqual([-32002, -32700, 0, -32602, -32602, -32602, -32602, 0]);
  expect(JSON.stringify(results)).not.toContain('private-value');
  expect(() => invoke('constructor', {})).toThrow();
  expect(() => invoke('migration.plan', { mode: 'reviewed', write: true })).toThrow();
});

it('resynchronizes after an oversized frame and refuses null parameters', () => {
  const responses = session([...start, 'x'.repeat(17000),
    { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'estate.map', arguments: null } },
    { jsonrpc: '2.0', id: 6, method: 'ping' }]);
  expect(responses.map(x => x.error?.code ?? 0)).toEqual([0, -32600, -32602, 0]);
});

it('isolates mutable limits between module calls', () => {
  const before = structuredClone(invoke('behavior.compare', { rule: 'weekday' }).limits);
  const result = invoke('estate.map', {});
  const saved = [...result.limits];
  try {
    result.limits.length = 0;
    expect(invoke('migration.plan', { mode: 'winter' }).limits).toEqual(before);
    expect(invoke('behavior.compare', { rule: 'weekday' }).limits).toEqual(before);
  } finally { result.limits.splice(0, result.limits.length, ...saved); }
});

it('handles an unterminated final frame', () => {
  const run = spawnSync(process.execPath, ['dist/shop-mcp.js'], {
    input: JSON.stringify({ jsonrpc: '2.0', method: 'ping', id: 9 }), encoding: 'utf8', timeout: 3000,
  });
  expect(run.stdout).toContain('"id":9');
});

it('answers ping while a disposable rehearsal is running', () => {
  const replies = session([...start, call('recovery.rehearse', { mode: 'interrupt' }),
    { jsonrpc: '2.0', id: 90, method: 'ping' }]);
  expect(replies.map(x => x.id)).toEqual([1, 90, 'recovery.rehearse']);
});

it('identifies operations that create temporary files', () => {
  const [, response] = session([...start, { jsonrpc: '2.0', method: 'tools/list', id: 3 }]);
  for (const tool of response.result.tools) {
    expect(tool.annotations.readOnlyHint).toBe(!tool.name.includes('rehearse') && !tool.name.includes('window'));
  }
});

it('bounds the batch queue without delaying ping or scheduling malformed messages', () => {
  const job = call('recovery.rehearse', { mode: 'interrupt' });
  const batch = Array.from({ length: 9 }, (_, i) => ({ ...job, id: i + 10 }));
  const replies = session([...start, { ...job, id: undefined }, { ...job, id: { private: true } },
    { ...job, jsonrpc: '1.0' }, call('recovery.rehearse', { mode: 'unknown' }), ...batch, { jsonrpc: '2.0', id: 90, method: 'ping' }]);
  expect(replies.slice(1, 6)).toMatchObject([
    { id: null, error: { code: -32600 } }, { id: null, error: { code: -32600 } },
    { id: 'recovery.rehearse', error: { code: -32602 } },
    { id: 18, error: { code: -32001 } }, { id: 90, result: {} },
  ]);
  expect(replies.slice(6).map(r => r.id)).toEqual([10, 11, 12, 13, 14, 15, 16, 17]);
  for (const reply of replies.slice(6)) expect(reply.result.structuredContent.decision).toBe('interrupted');
}, 12000);
