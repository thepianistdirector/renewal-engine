import { readFileSync } from 'node:fs';

export type Rule =
  | { kind: 'iso'; field: string }
  | { kind: 'header'; header: string; pattern: 'hex' | 'http-date' }
  | { kind: 'secret'; header: string }
  | { kind: 'port' };

export interface Observation {
  status: number;
  headers: Record<string, string>;
  bodyType: 'text' | 'json';
  body: unknown;
}

export interface RecordedCase {
  id: string;
  description: string;
  method: string;
  path: string;
  headers?: Record<string, string>;
  body?: string;
  expected: Observation;
  normalizers?: Rule[];
}

export interface Suite {
  schemaVersion: 1;
  recipeId: string;
  capturedFrom: string;
  cases: RecordedCase[];
}

function check(ok: unknown, path: string): asserts ok {
  if (!ok) throw new Error(`${path}: missing or invalid value`);
}

function object(value: unknown, path: string, keys?: string[]): Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value), path);
  if (keys) check(Object.keys(value).every(key => keys.includes(key)), path);
  return value as Record<string, unknown>;
}

function string(value: unknown, path: string): string {
  check(typeof value === 'string' && value.trim(), path);
  return value;
}

const token = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

function headers(value: unknown, path: string) {
  const seen = new Set<string>();
  for (const [name, v] of Object.entries(object(value, path))) {
    check(token.test(name) && !seen.has(name.toLowerCase()), path);
    check(typeof v === 'string' && !/[\r\n\0]/.test(v), path + '.' + name);
    seen.add(name.toLowerCase());
  }
}

function rules(value: unknown, path: string) {
  check(Array.isArray(value), path);
  const targets = new Set<string>();
  value.forEach((entry, i) => {
    const p = path + '[' + i + ']';
    const rule = object(entry, p);
    let target: string;
    switch (rule.kind) {
      case 'iso':
        object(rule, p, ['kind', 'field']);
        target = 'json:' + string(rule.field, p + '.field');
        break;
      case 'port':
        object(rule, p, ['kind']);
        target = 'port';
        break;
      case 'header':
      case 'secret':
        if (rule.kind === 'header') {
          object(rule, p, ['kind', 'header', 'pattern']);
          check(rule.pattern === 'hex' || rule.pattern === 'http-date', p + '.pattern');
        } else object(rule, p, ['kind', 'header']);
        check(token.test(string(rule.header, p + '.header')), p + '.header');
        target = 'header:' + String(rule.header).toLowerCase();
        break;
      default: throw new Error(p + '.kind: unknown normalizer');
    }
    check(!targets.has(target), p);
    targets.add(target);
  });
}

// Reject rounded integers on both sides of replay. Use strings for large identifiers.
export function checkJsonNumbers(body: unknown, path: string): void {
  const pending = [body];
  while (pending.length) {
    const value = pending.pop();
    if (typeof value === 'number') {
      check(Number.isFinite(value) && (!Number.isInteger(value) || Number.isSafeInteger(value)), path);
    } else if (value && typeof value === 'object') {
      for (const child of Object.values(value)) pending.push(child);
    }
  }
}

/** Validate a decoded JSON document. Diagnostics never interpolate response values. */
export function parseSuite(value: unknown): Suite {
  const suite = object(value, '$', ['schemaVersion', 'recipeId', 'capturedFrom', 'cases']);
  check(suite.schemaVersion === 1, 'schemaVersion');
  string(suite.recipeId, 'recipeId');
  const pin = string(suite.capturedFrom, 'capturedFrom');
  check(/^(?:@[\w.-]+\/)?[\w.-]+@(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(pin), 'capturedFrom');
  check(Array.isArray(suite.cases) && suite.cases.length, 'cases');
  const ids = new Set<string>();
  suite.cases.forEach((input, i) => {
    const p = 'cases[' + i + '].';
    const item = object(input, p.slice(0, -1),
      ['id', 'description', 'method', 'path', 'headers', 'body', 'expected', 'normalizers']);
    const id = string(item.id, p + 'id');
    check(/^[\w.-]+$/.test(id) && !ids.has(id), p + 'id');
    ids.add(id);
    string(item.description, p + 'description');
    check(/^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/.test(string(item.method, p + 'method')), p + 'method');
    const path = string(item.path, p + 'path');
    check(path.startsWith('/') && !path.startsWith('//') && !/[\\#\s]/.test(path), p + 'path');
    const url = new URL(path, 'http://127.0.0.1');
    check(url.pathname + url.search === path, p + 'path');
    if ('headers' in item) headers(item.headers, p + 'headers');
    if ('body' in item) check(typeof item.body === 'string' && !['GET', 'HEAD'].includes(String(item.method)), p + 'body');
    if ('normalizers' in item) rules(item.normalizers, p + 'normalizers');
    const e = object(item.expected, p + 'expected', ['status', 'headers', 'bodyType', 'body']);
    check(typeof e.status === 'number' && Number.isInteger(e.status) && e.status >= 100 && e.status <= 599,
      p + 'expected.status');
    headers(e.headers, p + 'expected.headers');
    check(e.bodyType === 'json' || e.bodyType === 'text', p + 'expected.bodyType');
    check(Object.hasOwn(e, 'body') && (e.bodyType === 'json' || typeof e.body === 'string'), p + 'expected.body');
    if (e.bodyType === 'json') checkJsonNumbers(e.body, p + 'expected.body');
  });
  return value as Suite;
}

// Compare decimal values without expanding exponents or relying on a rounded Number.
function decimal(token: string): string {
  const [mantissa, exponent = '0'] = token.split(/[eE]/);
  const [whole, fraction = ''] = mantissa!.replace(/^-/, '').split('.');
  const digits = (whole + fraction).replace(/^0+/, '');
  if (!digits) return '0';
  let end = digits.length;
  while (digits[end - 1] === '0') end--;
  const scale = Number(exponent) - fraction.length + (digits.length - end);
  return (token.startsWith('-') ? '-' : '') + digits.slice(0, end) + 'e' + scale;
}

export function parseJsonText(input: string): unknown {
  return JSON.parse(input, (_key: string, value: unknown, context?: { source?: string }) => {
    if (typeof value === 'number') {
      check(Number.isFinite(value) && !!context?.source && decimal(context.source) === decimal(String(value)), '$');
      // JSON reports serialize both signs as zero. Check precision before canonicalizing.
      if (value === 0) return 0;
    }
    return value;
  });
}

export function loadSuite(path: string): Suite {
  const input = readFileSync(path);
  let data: unknown;
  try {
    data = parseJsonText(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(input));
  } catch {
    throw new Error('$: invalid JSON');
  }
  return parseSuite(data);
}
