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
  for (const [i, [name, args, command]] of cases.entries()) {
    const expected = invoke(name, args);
    const cli = spawnSync(process.execPath, ['dist/shop.js', ...command], { encoding: 'utf8' });
    expect(JSON.parse(cli.stdout)).toEqual(expected);
    expect(answers[i].id).toBe(name);
    expect(answers[i].result.structuredContent).toEqual(expected);
    expect(JSON.parse(answers[i].result.content[0].text)).toEqual(expected);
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
