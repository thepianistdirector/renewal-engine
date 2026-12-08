export type Ecosystem = 'js-ts' | 'python';

export interface MigrationRuleSummary {
  id: string;
  pattern: string;
  replacement: string;
  automated: boolean;
  rationale: string;
}

export interface FaultCheckSpec {
  id: string;
  description: string;
  expectedFailureReason: string;
}

export interface RecipeManifest {
  id: string;
  name: string;
  ecosystem: Ecosystem;
  packageName: string;
  fromVersion: string;
  toVersion: string;
  pinnedBaselineVersion: string;
  pinnedTargetVersion: string;
  supportedRuntime: string;
  fixtureLicense: string;
  fixturePath: string;
  preservedContracts: string[];
  intentionalChanges: string[];
  outOfScope: string[];
  rules: MigrationRuleSummary[];
  faultChecks: FaultCheckSpec[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const NON_EMPTY_STRING_FIELDS: ReadonlyArray<keyof RecipeManifest> = [
  'id',
  'name',
  'packageName',
  'fromVersion',
  'toVersion',
  'pinnedBaselineVersion',
  'pinnedTargetVersion',
  'supportedRuntime',
  'fixtureLicense',
  'fixturePath',
];

const ALLOWED_ECOSYSTEMS = new Set<string>(['js-ts', 'python']);

// Exact versions only: a pin must never float.
// js-ts: SemVer 2.0.0 (numeric prerelease identifiers without leading zeros).
// python: PEP 440 public version (all accepted spellings, no local segment,
// specifiers or wildcards), following packaging's VERSION_PATTERN.
const SEMVER_PRERELEASE_ID = '(?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*)';
const EXACT_VERSION_RE: Record<Ecosystem, RegExp> = {
  'js-ts': new RegExp(
    '^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)' +
      `(?:-${SEMVER_PRERELEASE_ID}(?:\\.${SEMVER_PRERELEASE_ID})*)?` +
      '(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$',
  ),
  python: new RegExp(
    '^v?(?:\\d+!)?\\d+(?:\\.\\d+)*' +
      '(?:[-_.]?(?:alpha|a|beta|b|preview|pre|c|rc)[-_.]?\\d*)?' +
      '(?:-\\d+|[-_.]?(?:post|rev|r)[-_.]?\\d*)?' +
      '(?:[-_.]?dev[-_.]?\\d*)?$',
    'i',
  ),
};

export function validateRecipeManifest(input: unknown): ValidationResult {
  const errors: string[] = [];

  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { valid: false, errors: ['Manifest must be a non-null object'] };
  }

  const m = input as Record<string, unknown>;

  for (const field of NON_EMPTY_STRING_FIELDS) {
    const val = m[field];
    if (typeof val !== 'string' || val.trim().length === 0) {
      errors.push(`"${field}" must be a non-empty string`);
    }
  }

  if (typeof m.ecosystem !== 'string' || !ALLOWED_ECOSYSTEMS.has(m.ecosystem)) {
    errors.push(`"ecosystem" must be one of: ${[...ALLOWED_ECOSYSTEMS].join(', ')}`);
  } else {
    const exact = EXACT_VERSION_RE[m.ecosystem as Ecosystem];
    for (const pinField of ['pinnedBaselineVersion', 'pinnedTargetVersion'] as const) {
      const val = m[pinField];
      if (typeof val === 'string' && val.trim().length > 0 && !exact.test(val)) {
        errors.push(
          `"${pinField}" must be an exact ${m.ecosystem} version (no ranges, tags or wildcards), got "${val}"`,
        );
      }
    }
  }

  for (const listField of ['preservedContracts', 'outOfScope'] as const) {
    const arr = m[listField];
    if (!Array.isArray(arr) || arr.length === 0) {
      errors.push(`"${listField}" must be a non-empty array of strings`);
    } else if (arr.some((item) => typeof item !== 'string' || item.trim().length === 0)) {
      errors.push(`"${listField}" entries must be non-empty strings`);
    }
  }

  if (!Array.isArray(m.intentionalChanges)) {
    errors.push('"intentionalChanges" must be an array of strings');
  } else if (
    m.intentionalChanges.some((item) => typeof item !== 'string' || item.trim().length === 0)
  ) {
    errors.push('"intentionalChanges" entries must be non-empty strings');
  }

  if (!Array.isArray(m.rules) || m.rules.length === 0) {
    errors.push('"rules" must be a non-empty array');
  } else {
    for (const [idx, rule] of m.rules.entries()) {
      if (typeof rule !== 'object' || rule === null) {
        errors.push(`rules[${idx}] must be an object`);
        continue;
      }
      const r = rule as Record<string, unknown>;
      for (const f of ['id', 'pattern', 'replacement', 'rationale']) {
        if (typeof r[f] !== 'string' || (r[f] as string).trim().length === 0) {
          errors.push(`rules[${idx}].${f} must be a non-empty string`);
        }
      }
      if (typeof r.automated !== 'boolean') {
        errors.push(`rules[${idx}].automated must be a boolean`);
      }
    }
  }

  if (!Array.isArray(m.faultChecks) || m.faultChecks.length === 0) {
    errors.push('"faultChecks" must include at least one deliberate fault sensitivity check');
  } else {
    for (const [idx, fc] of m.faultChecks.entries()) {
      if (typeof fc !== 'object' || fc === null) {
        errors.push(`faultChecks[${idx}] must be an object`);
        continue;
      }
      const f = fc as Record<string, unknown>;
      for (const key of ['id', 'description', 'expectedFailureReason']) {
        if (typeof f[key] !== 'string' || (f[key] as string).trim().length === 0) {
          errors.push(`faultChecks[${idx}].${key} must be a non-empty string`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
