import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { applyEdits } from '../src/engine/edits.js';
import { mapProject, mapSource } from '../src/engine/mapper.js';
import type { Rule } from '../src/engine/rule.js';

const rule: Rule = {
  id: 'method',
  inspect({ call, source }) {
    const callee = call.expression;
    if (callee.getText(source) === 'app.del') {
      return [{ start: callee.getStart(source) + 4, end: callee.end, replacement: 'delete' }];
    }
    if (callee.getText(source) === 'router.del') return [{ reason: 'Confirm binding' }];
    return [];
  },
};

it('maps a real fixture call exactly once and preserves all other bytes', () => {
  const path = 'fixtures/express-4-to-5/app.mjs';
  const input = readFileSync(path, 'utf8');
  const { edits } = mapSource(path, input, [rule]);
  expect(edits).toHaveLength(1);
  const output = applyEdits(input, edits);
  expect(output).toBe(input.replace('app.del(', 'app.delete('));
  expect(mapSource(path, output, [rule]).edits).toEqual([]);
  expect(readFileSync(path, 'utf8')).toBe(input);
});

it('walks all five extensions without executing code or entering generated or linked folders', ({ onTestFinished }) => {
  const dir = mkdtempSync(join(tmpdir(), 'mapper-'));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  const text = [
    '// app.del(1)', 'const s = "app.del()"; /* app.del() */', 'throw Error(s);',
    '  wrap(app.del(1));', 'router.del(1); cache.del(1);',
  ].join('\r\n');
  for (const ext of ['js', 'mjs', 'cjs', 'ts', 'tsx']) {
    writeFileSync(join(dir, 'file.' + ext), text);
  }
  for (const skip of ['node_modules', 'dist', 'build', 'generated', '.git']) {
    mkdirSync(join(dir, skip));
    writeFileSync(join(dir, skip, 'bad.ts'), text);
  }
  symlinkSync(dir, join(dir, 'cycle'));
  const maps = mapProject(dir, [rule]);
  const files = maps.filter(f => f.edits.length);
  expect(maps.filter(f => !f.edits.length).map(f => f.file)).toEqual(['build', 'dist', 'generated']);
  expect(files.map(f => f.file)).toEqual(['file.cjs', 'file.js', 'file.mjs', 'file.ts', 'file.tsx']);
  for (const file of files) {
    expect(file.edits).toMatchObject([{ file: file.file, ruleId: 'method', line: 4, column: 8 }]);
    expect(file.review).toMatchObject([{ file: file.file, line: 5, column: 1, reason: 'Confirm binding' }]);
    expect(applyEdits(text, file.edits)).toBe(text.replace('app.del(1));', 'app.delete(1));'));
  }
});

it('rejects malformed syntax and edits outside the matched call', () => {
  expect(() => mapSource('bad.ts', 'app.del(', [rule])).toThrow('bad.ts');
  const unsafe: Rule = { id: 'wide', inspect: () => [{ start: 0, end: 1, replacement: 'X' }] };
  expect(() => mapSource('a.js', 'let x; app.del()', [unsafe])).toThrow('wide');
});

it('rejects non-UTF-8 bytes without rewriting or substituting them', ({ onTestFinished }) => {
  const dir = mkdtempSync(join(tmpdir(), 'mapper-'));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  const bytes = Buffer.from([0xff, 0xfe, 0x00]);
  const file = join(dir, 'legacy.js');
  writeFileSync(file, bytes);
  expect(() => mapProject(dir, [rule])).toThrow('legacy.js');
  expect(readFileSync(file)).toEqual(bytes);
});

it('surfaces unexamined source candidates without rewriting unsupported formats', ({ onTestFinished }) => {
  const dir = mkdtempSync(join(tmpdir(), 'unexamined-'));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  for (const ext of ['jsx', 'mts', 'cts']) writeFileSync(join(dir, 'server.' + ext), 'app.del(1)');
  for (const folder of ['out', 'build', 'generated', '.next', 'dist', 'coverage']) {
    mkdirSync(join(dir, 'src', folder), { recursive: true });
    writeFileSync(join(dir, 'src', folder, 'routes.ts'), 'app.del(1)');
  }
  const maps = mapProject(dir, [rule]);
  expect(maps.map(m => m.file)).toEqual([
    'server.cts', 'server.jsx', 'server.mts', 'src/.next', 'src/build', 'src/coverage', 'src/dist', 'src/generated', 'src/out',
  ]);
  for (const map of maps) {
    expect(map.edits).toHaveLength(0);
    expect(map.review[0]?.reason).toContain('Skipped');
  }
});
