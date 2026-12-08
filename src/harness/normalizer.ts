export type NormalizerRule =
  | {
      kind: 'json_field_iso_timestamp';
      field: string;
    }
  | {
      kind: 'header_pattern';
      header: string;
      pattern: string;
      placeholder: string;
    }
  | {
      kind: 'redact_secret_header';
      header: string;
    }
  | {
      kind: 'ephemeral_port_in_text';
      placeholder?: string;
    };

export interface RawHttpObservation {
  status: number;
  headers: Record<string, string>;
  bodyType: 'json' | 'text';
  body: unknown;
}

export interface NormalizedHttpObservation {
  status: number;
  headers: Record<string, string>;
  bodyType: 'json' | 'text';
  body: unknown;
  normalizationErrors: string[];
}

const ISO_8601_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const EPHEMERAL_LOOPBACK_PORT_RE = /\b(127\.0\.0\.1|localhost):\d{2,5}\b/g;

function cloneBody(body: unknown): unknown {
  if (body === null || typeof body !== 'object') return body;
  return structuredClone(body);
}

function getNestedTarget(
  root: Record<string, unknown>,
  fieldPath: string,
): { parent: Record<string, unknown>; key: string } | null {
  const parts = fieldPath.split('.').filter(Boolean);
  if (parts.length === 0) return null;
  let current: Record<string, unknown> = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const seg = parts[i]!;
    if (!Object.hasOwn(current, seg)) return null;
    const next = current[seg];
    if (typeof next !== 'object' || next === null || Array.isArray(next)) return null;
    current = next as Record<string, unknown>;
  }
  const key = parts[parts.length - 1]!;
  if (!Object.hasOwn(current, key)) return null;
  return { parent: current, key };
}

export function normalizeObservation(
  raw: RawHttpObservation,
  rules: ReadonlyArray<NormalizerRule>,
): NormalizedHttpObservation {
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw.headers)) {
    headers[k.toLowerCase()] = v;
  }

  let body = cloneBody(raw.body);
  const normalizationErrors: string[] = [];

  for (const rule of rules) {
    if (rule.kind === 'json_field_iso_timestamp') {
      if (raw.bodyType !== 'json' || typeof body !== 'object' || body === null || Array.isArray(body)) {
        normalizationErrors.push(`json_field_iso_timestamp(${rule.field}): body is not a JSON object`);
        continue;
      }
      const target = getNestedTarget(body as Record<string, unknown>, rule.field);
      if (!target) {
        normalizationErrors.push(`json_field_iso_timestamp(${rule.field}): field missing`);
        continue;
      }
      const value = target.parent[target.key];
      if (typeof value !== 'string' || !ISO_8601_RE.test(value) || Number.isNaN(Date.parse(value))) {
        normalizationErrors.push(
          `json_field_iso_timestamp(${rule.field}): expected ISO-8601 string, got ${JSON.stringify(value)}`,
        );
        continue;
      }
      target.parent[target.key] = '<ISO_TIMESTAMP>';
    } else if (rule.kind === 'header_pattern') {
      const key = rule.header.toLowerCase();
      if (!Object.hasOwn(headers, key)) {
        normalizationErrors.push(`header_pattern(${key}): header missing`);
        continue;
      }
      let regex: RegExp;
      try {
        regex = new RegExp(rule.pattern);
      } catch (err) {
        normalizationErrors.push(
          `header_pattern(${key}): invalid pattern "${rule.pattern}": ${(err as Error).message}`,
        );
        continue;
      }
      if (!regex.test(headers[key]!)) {
        normalizationErrors.push(
          `header_pattern(${key}): value "${headers[key]}" did not match /${rule.pattern}/`,
        );
        continue;
      }
      headers[key] = rule.placeholder;
    } else if (rule.kind === 'redact_secret_header') {
      const key = rule.header.toLowerCase();
      if (Object.hasOwn(headers, key)) {
        headers[key] = '<REDACTED_SECRET>';
      }
    } else if (rule.kind === 'ephemeral_port_in_text') {
      const placeholder = rule.placeholder ?? '$1:<PORT>';
      if (typeof body === 'string') {
        body = body.replace(EPHEMERAL_LOOPBACK_PORT_RE, placeholder);
      } else {
        normalizationErrors.push('ephemeral_port_in_text: body is not a string');
      }
    }
  }

  return {
    status: raw.status,
    headers,
    bodyType: raw.bodyType,
    body,
    normalizationErrors,
  };
}
