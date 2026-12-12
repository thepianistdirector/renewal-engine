import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { validateEdits } from './edits.js';
import type { FileMap, Rule } from './rule.js';

const excluded = new Set(['.git', 'node_modules']);
const outputs = new Set(['dist', 'build', 'coverage', 'out', 'generated', '.next']);
const supported = /\.(?:[cm]?js|tsx?)$/;

/** Parse only. No imports, project configuration or source code are evaluated. */
export function mapSource(file: string, text: string, rules: readonly Rule[]): FileMap {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const options = { allowJs: true, noLib: true, noResolve: true, types: [] };
  const program = ts.createProgram([file], options, {
    ...ts.createCompilerHost(options),
    getSourceFile: name => name === file ? source : undefined,
    fileExists: name => name === file,
    readFile: name => name === file ? text : undefined,
  });
  const problem = program.getSyntacticDiagnostics(source)[0];
  if (problem) {
    const pos = source.getLineAndCharacterOfPosition(problem.start ?? 0);
    throw new Error(`Invalid syntax at ${file}:${pos.line + 1}:${pos.character + 1}`);
  }
  const result: FileMap = { file, edits: [], review: [] };
  function visit(node: ts.Node) {
    if (ts.isCallExpression(node)) {
      const start = node.getStart(source);
      const { line, character } = source.getLineAndCharacterOfPosition(start);
      const location = { file, line: line + 1, column: character + 1 };
      for (const rule of rules) {
        for (const finding of rule.inspect({ ...location, call: node, source })) {
          const at = { ...location, ruleId: rule.id };
          if ('reason' in finding) {
            result.review.push({ ...at, reason: finding.reason });
          } else {
            if (finding.start < start || finding.end > node.end) {
              throw new Error(`Edit outside call for ${rule.id} in ${file}`);
            }
            result.edits.push({ ...finding, ...at });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  // Reject ambiguous plans before callers can display or persist them.
  validateEdits(text, result.edits);
  return result;
}

export function mapProject(root: string, rules: readonly Rule[]): FileMap[] {
  const files: FileMap[] = [];
  function walk(folder: string) {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
      const relative = folder ? folder + '/' + entry.name : entry.name;
      // Output-like names may hide source at any depth. Report the boundary without entering it.
      const ambiguous = entry.isDirectory() && outputs.has(entry.name);
      if (ambiguous || (entry.isFile() && /\.(jsx|[mc]ts)$/.test(entry.name))) {
        files.push({ file: relative, edits: [], review: [{
          file: relative, line: 1, column: 1, ruleId: 'mapper',
          reason: ambiguous ? 'Skipped possible generated directory' : 'Skipped unsupported source extension',
        }] });
      } else if (entry.isDirectory() && !excluded.has(entry.name)) {
        walk(relative);
      } else if (entry.isFile() && supported.test(entry.name) && !entry.name.endsWith('.d.ts')) {
        const bytes = readFileSync(join(root, relative));
        const text = bytes.toString('utf8');
        if (!bytes.equals(Buffer.from(text))) throw new Error('Invalid UTF-8 in ' + relative);
        files.push(mapSource(relative, text, rules));
      }
    }
  }
  walk('');
  return files.sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
}
