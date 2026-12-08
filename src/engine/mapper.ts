export interface TextEdit {
  start: number;
  end: number;
  replacement: string;
  ruleId: string;
  line: number;
  column: number;
  originalSnippet: string;
  rationale: string;
}

export interface ManualReviewItem {
  filePath: string;
  line: number;
  column: number;
  ruleId: string;
  snippet: string;
  reason: string;
}

export interface CodeMapResult {
  filePath: string;
  edits: TextEdit[];
  manualReview: ManualReviewItem[];
}

export interface TransformResult {
  filePath: string;
  originalSource: string;
  transformedSource: string;
  changed: boolean;
  alreadyMigrated: boolean;
  editsApplied: TextEdit[];
  manualReview: ManualReviewItem[];
}

/**
 * Applies non-overlapping character-range edits from right to left so all
 * untouched bytes, comments, indentation, and line endings stay intact.
 */
export function applyTextEdits(source: string, edits: ReadonlyArray<TextEdit>): string {
  if (edits.length === 0) return source;

  const sorted = [...edits].sort((a, b) => a.start - b.start);
  for (let i = 0; i < sorted.length; i++) {
    const curr = sorted[i]!;
    if (curr.start < 0 || curr.end > source.length || curr.start > curr.end) {
      throw new Error(`Invalid edit range [${curr.start}, ${curr.end}] for ${curr.ruleId}`);
    }
    if (i > 0) {
      const prev = sorted[i - 1]!;
      if (curr.start < prev.end) {
        throw new Error(
          `Overlapping edits between ${prev.ruleId} [${prev.start},${prev.end}] and ${curr.ruleId} [${curr.start},${curr.end}]`,
        );
      }
    }
  }

  let output = source;
  for (let i = sorted.length - 1; i >= 0; i--) {
    const edit = sorted[i]!;
    output = output.slice(0, edit.start) + edit.replacement + output.slice(edit.end);
  }
  return output;
}
