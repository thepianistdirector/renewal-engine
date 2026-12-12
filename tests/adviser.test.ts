import { expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { advise, dependencyMap, train, predict } from '../src/shop/adviser.js';
import { season } from '../src/shop/settlement.js';

it('keeps the observed fallback edge in the inventory', () => {
  expect(dependencyMap().edges).toEqual([
    { from: 'settlement', to: 'closing book', evidence: 16, first: '2024-01-26/trade' },
  ]);
});

it('induces a policy from labels instead of ignoring the examples', () => {
  const rows = season().filter(s => s.cents > 0);
  const tree = train(rows.map(sale => ({ sale, hold: sale.channel === 'retail' })));
  for (const s of rows) expect(predict(tree, s)).toBe(s.channel === 'retail');
  expect(() => train([])).toThrow('examples');
});

it('shows the wrong suggestion, evidence against it and correction without acting', () => {
  const early = advise('winter');
  expect(early.proposal).toBe('calendar');
  expect(early.trainingErrors).toBe(0);
  expect(early.counterexamples).toEqual(['2024-03-29/trade', '2024-03-31/trade']);
  expect(early.decision).toBe('blocked');
  const revised = advise('reviewed');
  expect(revised.proposal).toBe('weekday');
  expect(revised.decision).toBe('matched');
  expect(revised.counterexamples).toEqual([]);
  expect(revised.heldOut).toBe(0);
  for (const [mode, code] of [['winter', 1], ['reviewed', 0], ['unknown', 2]] as const) {
    const run = spawnSync(process.execPath, ['dist/shop.js', 'advise', mode], { encoding: 'utf8' });
    expect(run.status).toBe(code);
    if (code === 1) expect(JSON.parse(run.stdout)).toEqual(early);
  }
});

it('does not classify an internal map or advice failure as a blocked migration', () => {
  for (const args of [['map'], ['advise', 'winter']]) {
    const script = "console.log = () => { throw Error('output failed'); }; await import('./dist/shop.js');";
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', script, 'shop', ...args], { encoding: 'utf8' });
    expect(run.status).toBe(2);
    expect(run.stderr).toContain('Inconclusive');
  }
});
