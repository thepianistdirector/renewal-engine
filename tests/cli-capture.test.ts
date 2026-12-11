import { execFile, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { expect, it } from 'vitest';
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
