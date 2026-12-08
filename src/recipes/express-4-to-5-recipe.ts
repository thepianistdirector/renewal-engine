import ts from 'typescript';
import {
  applyTextEdits,
  type CodeMapResult,
  type ManualReviewItem,
  type TextEdit,
  type TransformResult,
} from '../engine/mapper.js';

export type Express4To5FaultMode = 'none' | 'wrong-redirect-status';

export interface Express4To5Options {
  faultMode?: Express4To5FaultMode;
}

const EXPRESS_ROUTER_METHODS = new Set([
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'del',
  'all',
  'use',
]);

function getLineAndCol(sf: ts.SourceFile, pos: number): { line: number; column: number } {
  const { line, character } = sf.getLineAndCharacterOfPosition(pos);
  return { line: line + 1, column: character + 1 };
}

function isNumericStatusLiteral(node: ts.Expression): number | null {
  if (ts.isNumericLiteral(node)) {
    const n = Number(node.text);
    if (Number.isInteger(n) && n >= 100 && n <= 599) {
      return n;
    }
  }
  return null;
}

function isStringLiteralLike(node: ts.Expression): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  return null;
}

function getScriptKind(filePath: string): ts.ScriptKind {
  if (filePath.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (filePath.endsWith('.ts') || filePath.endsWith('.mts') || filePath.endsWith('.cts')) {
    return ts.ScriptKind.TS;
  }
  if (filePath.endsWith('.jsx')) return ts.ScriptKind.JSX;
  return ts.ScriptKind.JS;
}

export function mapExpress4To5(
  filePath: string,
  source: string,
  options: Express4To5Options = {},
): CodeMapResult {
  const faultMode = options.faultMode ?? 'none';
  const sf = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true, getScriptKind(filePath));

  const edits: TextEdit[] = [];
  const manualReview: ManualReviewItem[] = [];

  function visit(node: ts.Node): void {
    // Detect req.host property access (Express 5 includes port in req.host).
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'host') {
      const receiverText = node.expression.getText(sf);
      if (receiverText === 'req' || receiverText === 'request') {
        const { line, column } = getLineAndCol(sf, node.getStart(sf));
        manualReview.push({
          filePath,
          line,
          column,
          ruleId: 'express5-req-host-port-change',
          snippet: node.getText(sf),
          reason:
            'Express 5 changed req.host to retain the port number; verify whether req.hostname is required.',
        });
      }
    }

    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const propAccess = node.expression;
      const receiverText = propAccess.expression.getText(sf);
      const methodName = propAccess.name.text;
      const args = node.arguments;

      // 1. app.del(...) / router.del(...) -> .delete(...)
      if (methodName === 'del' && args.length >= 2) {
        const start = propAccess.name.getStart(sf);
        const end = propAccess.name.getEnd();
        const { line, column } = getLineAndCol(sf, start);
        edits.push({
          start,
          end,
          replacement: 'delete',
          ruleId: 'express5-app-del',
          line,
          column,
          originalSnippet: node.getText(sf),
          rationale: 'app.del() was removed in Express 5; replace with app.delete().',
        });
      }

      // 2. res.sendfile(...) -> res.sendFile(...)
      if (methodName === 'sendfile' && args.length >= 1) {
        const start = propAccess.name.getStart(sf);
        const end = propAccess.name.getEnd();
        const { line, column } = getLineAndCol(sf, start);
        edits.push({
          start,
          end,
          replacement: 'sendFile',
          ruleId: 'express5-res-sendfile',
          line,
          column,
          originalSnippet: node.getText(sf),
          rationale: 'Lowercase res.sendfile() was removed in Express 5; replace with res.sendFile().',
        });
      }

      // 3. res.redirect(url, status) -> res.redirect(status, url)
      if (methodName === 'redirect' && args.length === 2) {
        const first = args[0]!;
        const second = args[1]!;
        const firstNum = isNumericStatusLiteral(first);
        const secondNum = isNumericStatusLiteral(second);

        if (firstNum === null && secondNum !== null) {
          const start = node.getStart(sf);
          const end = node.getEnd();
          const { line, column } = getLineAndCol(sf, start);
          const urlText = first.getText(sf);
          const targetStatus =
            faultMode === 'wrong-redirect-status' && secondNum === 301 ? 302 : secondNum;
          edits.push({
            start,
            end,
            replacement: `${receiverText}.redirect(${targetStatus}, ${urlText})`,
            ruleId: 'express5-res-redirect-arg-order',
            line,
            column,
            originalSnippet: node.getText(sf),
            rationale: 'Express 5 requires res.redirect(status, url) instead of res.redirect(url, status).',
          });
        } else if (firstNum === null && secondNum === null) {
          const { line, column } = getLineAndCol(sf, node.getStart(sf));
          manualReview.push({
            filePath,
            line,
            column,
            ruleId: 'express5-res-redirect-dynamic',
            snippet: node.getText(sf),
            reason:
              'Two-argument redirect with non-literal status cannot be safely reordered automatically; verify (status, url) order manually.',
          });
        }
      }

      // 4. res.json(status, body) -> res.status(status).json(body)
      // 5. res.send(status, body) -> res.status(status).send(body)
      if ((methodName === 'json' || methodName === 'send') && args.length === 2) {
        const first = args[0]!;
        const second = args[1]!;
        const statusNum = isNumericStatusLiteral(first);
        if (statusNum !== null) {
          const start = node.getStart(sf);
          const end = node.getEnd();
          const { line, column } = getLineAndCol(sf, start);
          const bodyText = second.getText(sf);
          edits.push({
            start,
            end,
            replacement: `${receiverText}.status(${statusNum}).${methodName}(${bodyText})`,
            ruleId:
              methodName === 'json'
                ? 'express5-res-json-status-body'
                : 'express5-res-send-status-body',
            line,
            column,
            originalSnippet: node.getText(sf),
            rationale: `Express 5 removed res.${methodName}(status, body); use res.status(status).${methodName}(body).`,
          });
        }
      }

      // Flag wildcard route patterns (*) for human review (path-to-regexp v8 breaking change).
      if (EXPRESS_ROUTER_METHODS.has(methodName) && args.length >= 2) {
        const routeArg = args[0]!;
        const literal = isStringLiteralLike(routeArg);
        if (literal !== null && literal.includes('*') && !literal.includes('{*')) {
          const { line, column } = getLineAndCol(sf, routeArg.getStart(sf));
          manualReview.push({
            filePath,
            line,
            column,
            ruleId: 'express5-wildcard-route',
            snippet: node.getText(sf),
            reason:
              'Express 5 (path-to-regexp v8) requires named splat syntax (e.g. /{*splat} for root-inclusive catch-all) and changes req.params[0]; review manually.',
          });
        }
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sf);
  return { filePath, edits, manualReview };
}

export function applyExpress4To5Recipe(
  filePath: string,
  source: string,
  options: Express4To5Options = {},
): TransformResult {
  const mapped = mapExpress4To5(filePath, source, options);
  const transformedSource = applyTextEdits(source, mapped.edits);
  const changed = transformedSource !== source;

  return {
    filePath,
    originalSource: source,
    transformedSource,
    changed,
    alreadyMigrated: !changed,
    editsApplied: mapped.edits,
    manualReview: mapped.manualReview,
  };
}
