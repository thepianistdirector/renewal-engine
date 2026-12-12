import { execFile, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createServer, type Server } from 'node:http';
import { expect, it, vi } from 'vitest';
import { createApp } from '../fixtures/express-4-to-5/app.mjs';
import express4 from 'express4';

it('rejects typos, missing files, duplicate options and non-loopback origins', () => {
  for (const [args, problem] of [
    [['list-recipes', '--jsn'], '--jsn'],
    [['capture', '--suite', 'missing', '--url', 'http://127.0.0.1:3210'], 'suite'],
    [['capture', '--suite', 'a', '--suite', 'b'], '--suite'],
    [['capture', '--suite', 'a', '--url', 'https://example.invalid'], '127.0.0.1'],
  ] as const) {
    const run = spawnSync(process.execPath, ['dist/cli.js', ...args], { encoding: 'utf8' });
    expect(run.status).toBe(2);
    expect(run.stderr).toContain(problem);
  }
  const help = spawnSync(process.execPath, ['dist/cli', '--help'], { encoding: 'utf8' });
  expect(help.stdout).toContain('renewal capture');
});

it('uses the real Express 4 app and names a mismatched field', async ({ onTestFinished }) => {
  const dir = mkdtempSync(tmpdir() + '/capture-');
  const file = dir + '/suite.json';
  const server: Server = createApp(express4).listen(0, '127.0.0.1');
  onTestFinished(() => {
    server.close();
    rmSync(dir, { recursive: true });
  });
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  const suite = JSON.parse(readFileSync('docs/recordings.md', 'utf8').split('```json')[1]!.split('```')[0]!);
  for (const [status, code] of [[200, 0], [201, 1]] as const) {
    const out = dir + '/result-' + status;
    suite.cases[0].expected.status = status;
    writeFileSync(file, JSON.stringify(suite));
    const args = ['dist/cli.js', 'capture', '--suite', file, '--url', url, '--out', out];
    await new Promise<void>((resolve, reject) => {
      execFile(process.execPath, args, (error, stdout) => {
        try {
          expect(error?.code ?? 0).toBe(code);
          expect(stdout).toContain(code ? 'FAIL health status' : 'PASS health');
          const result = JSON.parse(readFileSync(out, 'utf8'));
          expect(result[0].mismatches).toEqual(code ? [{ field: 'status', expected: 201, actual: 200 }] : []);
          resolve();
        } catch (e) { reject(e); }
      });
    });
  }
});

it('reserves the report before a mutating request', async ({ onTestFinished }) => {
  const { createServer } = await import('node:http');
  const { capture } = await import('../src/commands/capture.js');
  const dir = mkdtempSync(tmpdir() + '/reserve-');
  const file = dir + '/suite.json';
  let calls = 0;
  const server = createServer((_, res) => { calls++; res.end(); }).listen(0, '127.0.0.1');
  onTestFinished(() => { server.close(); rmSync(dir, { recursive: true }); });
  await once(server, 'listening');
  const suite = JSON.parse(readFileSync('docs/recordings.md', 'utf8').split('```json')[1]!.split('```')[0]!);
  suite.cases[0].method = 'DELETE';
  writeFileSync(file, JSON.stringify(suite));
  const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  const result = await capture(['--suite', file, '--url', url, '--out', file]);
  expect(result.exitCode).toBe(2);
  expect(calls).toBe(0);
  expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(suite);
});

it('dispatches capture and help consistently from the module', async () => {
  const { runCli } = await import('../src/cli.js');
  const run = await runCli(['capture', '--suite', 'missing', '--url', 'http://127.0.0.1:1']);
  expect(run.stderr).toContain('Could not read suite');
  expect((await runCli(['-h', 'a', 'b'])).exitCode).toBe(0);
});

it('removes only its own empty reservation if replay fails', async ({ onTestFinished }) => {
  const { capture } = await import('../src/commands/capture.js');
  const replay = await import('../src/harness/replay.js');
  const dir = mkdtempSync(tmpdir() + '/capture-');
  onTestFinished(() => { vi.restoreAllMocks(); rmSync(dir, { recursive: true }); });
  const file = dir + '/suite.json';
  const out = dir + '/report';
  writeFileSync(file, readFileSync('docs/recordings.md', 'utf8').split('```json')[1]!.split('```')[0]!);
  const args = ['--suite', file, '--url', 'http://127.0.0.1:3210', '--out', out];
  const stub = vi.spyOn(replay, 'replaySuite').mockRejectedValueOnce(new Error('aborted'));
  expect((await capture(args)).exitCode).toBe(2);
  expect(existsSync(out)).toBe(false);
  stub.mockImplementationOnce(async () => {
    rmSync(out);
    writeFileSync(out, '');
    throw new Error('replaced');
  });
  expect((await capture(args)).exitCode).toBe(2);
  expect(existsSync(out)).toBe(true);
});

it('compares signed JSON zero consistently from recording file through report', async ({ onTestFinished }) => {
  const { capture } = await import('../src/commands/capture.js');
  const dir = mkdtempSync(tmpdir() + '/zero-');
  const file = dir + '/recording';
  const server = createServer((req, res) => res.end(req.url === '/negative' ? '{"amount":-0}' : '{"amount":0}'))
    .listen(0, '127.0.0.1');
  onTestFinished(() => { server.close(); rmSync(dir, { recursive: true }); });
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  const cases = ['negative', 'positive'].map(id => ({
    id, description: 'Zero amount', method: 'GET', path: '/' + id,
    expected: { status: 200, headers: {}, bodyType: 'json', body: { amount: id === 'negative' ? 0 : 'minus' } },
  }));
  writeFileSync(file, JSON.stringify({ schemaVersion: 1, recipeId: 'demo', capturedFrom: 'demo@1.0.0', cases })
    .replace('"minus"', '-0'));
  const out = dir + '/report';
  const result = await capture(['--suite', file, '--url', url, '--out', out]);
  expect(result.exitCode).toBe(0);
  expect(JSON.parse(readFileSync(out, 'utf8'))).toEqual(cases.map(({ id }) => ({ id, mismatches: [] })));
});
