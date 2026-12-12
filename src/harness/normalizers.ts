import type { Observation, Rule } from './suite.js';

function invalid(kind: string): never {
  throw new Error(`Missing or malformed ${kind} target`);
}

function cleanPort(text: string): string {
  const cleaned = text.replace(/((?:^|\s)(?:https?:\/\/)?)(127\.0\.0\.1|localhost):(\d+)(?=$|[\s/?#])/g,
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
  const secrets = [...targets].sort((a, b) => b.length - a.length);
  if (secrets.some(s => input.bodyType.includes(s))) invalid('secret');
  function scrub(value: unknown): unknown {
    if (typeof value === 'string') {
      let out = value;
      for (const secret of secrets) out = out.replaceAll(secret, '<redacted>');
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
