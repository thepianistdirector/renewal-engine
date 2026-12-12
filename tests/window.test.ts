import { it, expect } from 'vitest';
import { compatibilityWindow, safeOrder } from '../src/shop/window.js';

it('derives ordering from observed compatibility and refuses to cross a broken bridge', () => {
  const report = compatibilityWindow();
  expect(report.matrix).toHaveLength(9);
  expect(report.matrix.filter(x => x.matched === 185)).toHaveLength(5);
  expect(report.order).toEqual([
    'tab + old', 'tab + dual', 'mixed + dual', 'json + dual', 'json + new',
  ]);
  expect(report.matrix.find(x => x.feed === 'mixed' && x.reader === 'new')?.failure).toBe('unsupported layout');
  expect(report.matrix.find(x => x.feed === 'json' && x.reader === 'old')?.failure).toBe('unsupported layout');
  expect(safeOrder(report.matrix.filter(x => x.feed !== 'mixed'))).toEqual([]);
  expect(safeOrder(report.matrix.map(x => x.feed === 'mixed' ? { ...x, matched: 184 } : x))).toEqual([]);
});
