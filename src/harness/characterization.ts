import fs from 'node:fs';
import {
  normalizeObservation,
  type NormalizerRule,
  type NormalizedHttpObservation,
} from './normalizer.js';

export interface ExpectedHttpResponse {
  status: number;
  headers?: Record<string, string>;
  bodyType: 'json' | 'text';
  body: unknown;
}

export interface CharacterizationCase {
  id: string;
  description: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  headers?: Record<string, string>;
  body?: string;
  expected: ExpectedHttpResponse;
  normalizers?: NormalizerRule[];
}

export interface CharacterizationSuite {
  schemaVersion: 1;
  recipeId: string;
  capturedFrom: string;
  cases: CharacterizationCase[];
}

export interface CaseMismatch {
  field: string;
  expected: unknown;
  actual: unknown;
}

export interface CaseRunResult {
  id: string;
  passed: boolean;
  mismatches: CaseMismatch[];
  observed: NormalizedHttpObservation;
}

export interface SuiteRunResult {
  recipeId: string;
  passed: boolean;
  total: number;
  passedCount: number;
  failedCount: number;
  results: CaseRunResult[];
}

function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJson(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(',')}}`;
}

export function loadCharacterizationSuite(filePath: string): CharacterizationSuite {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as CharacterizationSuite;
  if (raw.schemaVersion !== 1 || !Array.isArray(raw.cases) || raw.cases.length === 0) {
    throw new Error(`Invalid characterization suite at ${filePath}`);
  }
  return raw;
}

export async function observeHttpCase(
  baseUrl: string,
  caseDef: CharacterizationCase,
): Promise<NormalizedHttpObservation> {
  const init: RequestInit = {
    method: caseDef.method,
    redirect: 'manual',
  };
  if (caseDef.headers) {
    init.headers = caseDef.headers;
  }
  if (caseDef.body !== undefined) {
    init.body = caseDef.body;
  }

  const response = await fetch(`${baseUrl}${caseDef.path}`, init);

  const rawHeaders: Record<string, string> = {};
  response.headers.forEach((value, key) => {
    rawHeaders[key.toLowerCase()] = value;
  });

  const text = await response.text();
  let parsedBody: unknown = text;
  const parseErrors: string[] = [];

  if (caseDef.expected.bodyType === 'json') {
    try {
      parsedBody = JSON.parse(text);
    } catch (err) {
      parseErrors.push(`Expected JSON response body, got invalid JSON: ${(err as Error).message}`);
    }
  }

  const normalized = normalizeObservation(
    {
      status: response.status,
      headers: rawHeaders,
      bodyType: caseDef.expected.bodyType,
      body: parsedBody,
    },
    caseDef.normalizers ?? [],
  );

  if (parseErrors.length > 0) {
    normalized.normalizationErrors.unshift(...parseErrors);
  }
  return normalized;
}

export function compareObservation(
  expected: ExpectedHttpResponse,
  observed: NormalizedHttpObservation,
): CaseMismatch[] {
  const mismatches: CaseMismatch[] = [];

  for (const err of observed.normalizationErrors) {
    mismatches.push({
      field: 'normalizer',
      expected: 'valid normalized value',
      actual: err,
    });
  }

  if (observed.status !== expected.status) {
    mismatches.push({
      field: 'status',
      expected: expected.status,
      actual: observed.status,
    });
  }

  if (expected.headers) {
    for (const [rawKey, expectedValue] of Object.entries(expected.headers)) {
      const key = rawKey.toLowerCase();
      const actualValue = observed.headers[key];
      if (actualValue !== expectedValue) {
        mismatches.push({
          field: `header:${key}`,
          expected: expectedValue,
          actual: actualValue ?? null,
        });
      }
    }
  }

  if (expected.bodyType === 'json') {
    if (stableJson(observed.body) !== stableJson(expected.body)) {
      mismatches.push({
        field: 'body',
        expected: expected.body,
        actual: observed.body,
      });
    }
  } else if (observed.body !== expected.body) {
    mismatches.push({
      field: 'body',
      expected: expected.body,
      actual: observed.body,
    });
  }

  return mismatches;
}

export async function runCharacterizationSuite(
  baseUrl: string,
  suite: CharacterizationSuite,
): Promise<SuiteRunResult> {
  const results: CaseRunResult[] = [];
  for (const caseDef of suite.cases) {
    const observed = await observeHttpCase(baseUrl, caseDef);
    const mismatches = compareObservation(caseDef.expected, observed);
    results.push({
      id: caseDef.id,
      passed: mismatches.length === 0,
      mismatches,
      observed,
    });
  }

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;

  return {
    recipeId: suite.recipeId,
    passed: failedCount === 0,
    total: results.length,
    passedCount,
    failedCount,
    results,
  };
}
