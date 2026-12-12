import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const source = 'fixtures/express-4-to-5/app.mjs';

it.each([
  ['', 0, 'Candidate 5.1.0: 8/8'],
  ['--broken', 1, 'REGRESSION redirect status 301 -> 302'],
  ['--omit-redirect', 2, 'INCONCLUSIVE'],
  ['--interrupt', 2, 'Interrupted before boot'],
] as const)('rehearses %s and restores the baseline', (flag, code, finding) => {
  const before = readFileSync(source);
  const run = spawnSync(process.execPath, ['dist/demo.js', ...(flag ? [flag] : [])],
    { encoding: 'utf8', timeout: 12000 });
  expect(run.status, run.stderr).toBe(code);
  expect(run.stdout).toContain('Baseline 4.21.2: 8/8');
  expect(run.stdout).toContain(finding);
  expect(run.stdout).toContain('Rollback 4.21.2: 8/8');
  expect(run.stdout).toContain('Unmeasured');
  if (flag === '--omit-redirect') expect(run.stdout).toContain('Negative control 5.1.0: 7/7');
  if (flag === '--broken') {
    expect(run.stdout).toContain('REGRESSION redirect body');
    expect(run.stdout).not.toContain('REGRESSION redirect headers.location');
  }
  if (!flag) {
    expect(run.stdout).toContain('CAUGHT redirect status 301 -> 302');
    expect(run.stdout).toContain('Second pass: no changes');
    expect(run.stdout).toContain("+    res.redirect(301, '/v2/items');");
  }
  expect(readFileSync(source)).toEqual(before);
}, 15000);

it('treats a stalled candidate as missing evidence and still verifies rollback', () => {
  // Redirect only the candidate health probe to an unresponsive local fixture.
  const script = `
    import { createServer } from 'node:http';
    import { once } from 'node:events';
    const stall = createServer(() => {}).listen(0, '127.0.0.1');
    await once(stall, 'listening');
    const send = globalThis.fetch;
    let health = 0;
    globalThis.fetch = (url, options) => send(
      url.pathname === '/health' && ++health === 2 ? 'http://127.0.0.1:' + stall.address().port : url, options);
    try { await import('./dist/demo.js'); }
    finally { stall.closeAllConnections(); stall.close(); }
  `;
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8', timeout: 15000 });
  expect(run.status, run.stdout).toBe(2);
  expect(run.stdout).toContain('INCONCLUSIVE: Candidate health timeout');
  expect(run.stdout).not.toContain('REGRESSION health');
  expect(run.stdout).toContain('Rollback 4.21.2: 8/8');
}, 18000);

it('requires a complete negative control even when the redirect status changed', () => {
  const script = `
    const send = globalThis.fetch;
    let redirects = 0;
    globalThis.fetch = async (url, options) => {
      const response = await send(url, options);
      if (url.pathname !== '/legacy-redirect' || ++redirects !== 3) return response;
      await response.body?.cancel();
      return new Response(Uint8Array.of(255), { status: response.status, headers: response.headers });
    };
    await import('./dist/demo.js');
  `;
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8', timeout: 12000 });
  expect(run.status, run.stdout).toBe(2);
  expect(run.stdout).toContain('INCONCLUSIVE');
  expect(run.stdout).not.toContain('CAUGHT redirect');
  expect(run.stdout).toContain('Rollback 4.21.2: 8/8');
}, 15000);
