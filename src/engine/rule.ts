import type ts from 'typescript';
import type { Edit } from './edits.js';

export interface Location {
  file: string;
  /** One-based position of the containing call. */
  line: number;
  column: number;
}

export interface Rule {
  id: string;
  /** Trusted rules classify receivers. A method name alone does not identify Express. */
  inspect(input: Location & { call: ts.CallExpression; source: ts.SourceFile }):
    readonly (Omit<Edit, 'ruleId'> | { reason: string })[];
}

export interface FileMap {
  file: string;
  edits: (Location & Edit)[];
  review: (Location & { ruleId: string; reason: string })[];
}
