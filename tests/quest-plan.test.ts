import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('requires a unique catalog match with a real outcome for every quarter wave', ({ onTestFinished }) => {
  const cwd = mkdtempSync(join(tmpdir(), 'quarter-'));
  onTestFinished(() => rmSync(cwd, { recursive: true }));
  for (const dir of ['scripts', 'tanduna']) mkdirSync(join(cwd, dir));
  const validator = 'scripts/validate-quests.mjs';
  copyFileSync(validator, join(cwd, validator));
  const catalog = JSON.parse(readFileSync('tanduna/quests.json', 'utf8'));
  const plan = JSON.parse(readFileSync('tanduna/quarter-plan.json', 'utf8'));
  function run() {
    writeFileSync(join(cwd, 'tanduna/quests.json'), JSON.stringify(catalog));
    writeFileSync(join(cwd, 'tanduna/quarter-plan.json'), JSON.stringify(plan));
    return spawnSync(process.execPath, [validator], { cwd, encoding: 'utf8' });
  }
  expect(run().status).toBe(0);
  const first = plan.waves[0];
  plan.waves.push({ ...first, quests: [] });
  expect(run().stderr).toContain('duplicate wave ID');
  plan.waves.pop();
  plan.waves.push({ id: 'W7', quests: [] });
  expect(run().stderr).toContain('Inconsistent demo for W7');
  plan.waves.pop();
  const wave = catalog.waves.find((w: { id: string }) => w.id === first.id);
  wave.outcome = first.outcome = ' ';
  expect(run().stderr).toContain('Inconsistent demo for ' + first.id);
});
