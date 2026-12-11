export interface Edit {
  ruleId: string;
  start: number;
  end: number;
  replacement: string;
}

// TypeScript indexes UTF-16 code units. Never cut an existing surrogate pair in two.
function boundary(source: string, offset: number) {
  return Number.isSafeInteger(offset) && offset >= 0 && offset <= source.length
    && !(offset > 0 && /[\uD800-\uDBFF]/.test(source.charAt(offset - 1))
      && /[\uDC00-\uDFFF]/.test(source.charAt(offset)));
}

export function validateEdits(source: string, changes: readonly Edit[]): Edit[] {
  const sorted = [...changes].sort((a, b) => a.start - b.start);
  let previous: Edit | undefined;
  for (const edit of sorted) {
    if (!boundary(source, edit.start) || !boundary(source, edit.end) || edit.end < edit.start) {
      throw new Error('Invalid source range for ' + edit.ruleId);
    }
    if (previous && (edit.start < previous.end || edit.start === previous.start)) {
      throw new Error(`Overlapping edits from ${previous.ruleId} and ${edit.ruleId}`);
    }
    previous = edit;
  }
  return sorted;
}

/** Apply half-open ranges from the original source. Adjacent edits may touch. */
export function applyEdits(source: string, changes: readonly Edit[]): string {
  return validateEdits(source, changes).reduceRight((text, { start, end, replacement }) =>
    text.slice(0, start) + replacement + text.slice(end), source);
}
