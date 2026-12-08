import fs from 'node:fs';
import {
  applyExpress4To5Recipe,
  type Express4To5Options,
} from '../recipes/express-4-to-5-recipe.js';
import type { TransformResult } from './mapper.js';

export interface ApplyFileOptions extends Express4To5Options {
  write?: boolean;
}

export function applyExpress4To5ToFile(
  filePath: string,
  options: ApplyFileOptions = {},
): TransformResult {
  const source = fs.readFileSync(filePath, 'utf8');
  const result = applyExpress4To5Recipe(filePath, source, options);
  if (options.write && result.changed) {
    fs.writeFileSync(filePath, result.transformedSource, 'utf8');
  }
  return result;
}
