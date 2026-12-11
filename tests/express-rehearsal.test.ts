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
