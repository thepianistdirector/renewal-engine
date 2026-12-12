import { expect, it } from 'vitest';
import { applyEdits } from '../src/engine/edits.js';

const left = { start: 0, end: 2, replacement: 'abc', ruleId: 'first' };
const right = { start: 2, end: 4, replacement: 'x', ruleId: 'second' };

it('uses original UTF-16 offsets, even beside CRLF and multibyte text', () => {
  const source = 'abcd\r\n🌳é\r\n';
  expect(applyEdits(source, [right, left])).toBe('abcx\r\n🌳é\r\n');
  expect(applyEdits(source, [])).toBe(source);
  expect(() => applyEdits(source, [{ ...left, end: 7 }])).toThrow('first');
});

it('names both overlapping rules and rejects invalid or ambiguous ranges', () => {
  expect(() => applyEdits('abcd', [left, { ...right, start: 1 }])).toThrow(/first.*second/);
  expect(() => applyEdits('abcd', [{ ...left, end: 0 }, { ...right, start: 0 }])).toThrow(/first.*second/);
  for (const end of [NaN, Infinity, -1, 0.1, 5]) {
    expect(() => applyEdits('abcd', [{ ...left, end }])).toThrow('first');
  }
});
