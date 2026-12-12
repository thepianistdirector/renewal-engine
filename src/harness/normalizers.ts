import type { Observation, Rule } from './suite.js';

function invalid(kind: string): never {
  throw new Error(`Missing or malformed ${kind} target`);
}

function cleanPort(text: string): string {
  // Only a token boundary can introduce an address. A quote may open
  // a URL-valued attribute, but a bare '=' inside a path is literal.
  const address = /((?:^|\s)(?:(?:(?:[\w:-]+=)?["']|[(<])?https?:\/\/)?)(127\.0\.0\.1|localhost):(\d+)(?=$|[\s/?#"'<>)])/g;
  const cleaned = text.replace(address,
    (_, prefix, host, port) => {
      if (Number(port) < 1 || Number(port) > 65535) invalid('port');
      return prefix + host + ':<port>';
    });
  return cleaned === text ? invalid('port') : cleaned;
}

export function normalize(input: Observation, rules: readonly Rule[]): Observation {
  const headers: Record<string, string> = Object.create(null);
  for (const [key, value] of Object.entries(input.headers)) {
    const name = key.toLowerCase();
    if (Object.hasOwn(headers, name)) invalid('header');
    headers[name] = value;
  }
  const targets = new Set<string>();
  let body = structuredClone(input.body);
  for (const rule of rules) {
    switch (rule.kind) {
      case 'secret': {
        const key = rule.header.toLowerCase();
        const value = headers[key];
        if (!value?.trim()) invalid('secret');
        targets.add(value);
        headers[key] = '<redacted>';
        break;
      }
      case 'header': {
        const key = rule.header.toLowerCase();
        const value = headers[key];
        if (!value || !(rule.pattern === 'hex'
          ? /^[a-f\d]+$/i.test(value)
          : Number.isFinite(Date.parse(value)) && new Date(value).toUTCString() === value)) invalid('header');
        headers[key] = '<' + rule.pattern + '>';
        break;
      }
      case 'iso': {
        if (input.bodyType !== 'json' || !body || typeof body !== 'object' || Array.isArray(body)
          || !Object.hasOwn(body, rule.field)) invalid('iso');
        const record = body as Record<string, unknown>;
        const value = record[rule.field];
        if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))
          || new Date(value).toISOString() !== value) invalid('iso');
        record[rule.field] = '<iso>';
        break;
      }
      case 'port':
        if (input.bodyType !== 'text' || typeof body !== 'string') invalid('port');
        body = cleanPort(body);
    }
  }

  // A server can echo the same secret elsewhere. Fail closed on unsafe keys or collisions.
  if (!targets.size) return { ...input, headers, body };
  const secrets = [...targets];
  if (secrets.some(s => input.bodyType.includes(s))) invalid('secret');
  function scrub(value: unknown): unknown {
    if (typeof value === 'string') {
      // Find every interval before replacing any text. A replacement can hide
      // the start of another match and leak its suffix (abcd + cdef).
      let ends: Uint32Array | undefined;
      for (const secret of secrets) {
        for (let i = value.indexOf(secret); i >= 0; i = value.indexOf(secret, i + 1)) {
          ends ??= new Uint32Array(value.length);
          ends[i] = Math.max(ends[i]!, i + secret.length);
        }
      }
      if (!ends) return value;
      let out = '';
      let cursor = 0;
      for (let i = 0; i < ends.length; i++) {
        if (!ends[i]) continue;
        if (i >= cursor) out += value.slice(cursor, i) + '<redacted>';
        cursor = Math.max(cursor, ends[i]!);
      }
      out += value.slice(cursor);
      if (secrets.some(s => out.includes(s))) invalid('secret');
      return out;
    }
    if (Array.isArray(value)) return value.map(scrub);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, v]) => {
        if (secrets.some(s => key.includes(s))) invalid('secret');
        return [key, scrub(v)];
      }));
    }
    return value;
  }
  return { status: input.status, bodyType: input.bodyType,
    headers: scrub(headers) as Record<string, string>, body: scrub(body) };
}
