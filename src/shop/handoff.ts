import { createHash } from 'node:crypto';
import { advise } from './adviser.js';
import { compare, observe, rules, season, type Rule } from './settlement.js';

export interface Policy {
  version: 1;
  fixture: 'shop/1';
  rule: Rule;
  note: string;
}

export const newPolicy = (): Policy => ({ version: 1, fixture: 'shop/1', rule: 'fallback', note: '' });
const digest = (text: string) => createHash('sha256').update(text).digest('hex');

function fields(value: unknown, names: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).length !== names.length || names.some(name => !Object.hasOwn(value, name))) {
    throw new Error('Invalid or extra fields');
  }
  const row = value as Record<string, unknown>;
  if (row.version !== 1 || row.fixture !== 'shop/1') throw new Error('Unsupported version or fixture');
  return row;
}

export function readPolicy(input: string): Policy {
  const p = fields(JSON.parse(input), ['version', 'fixture', 'rule', 'note']);
  if (typeof p.note !== 'string' || !rules.includes(p.rule as Rule)) throw new Error('Invalid policy');
  return { version: 1, fixture: 'shop/1', rule: p.rule as Rule, note: p.note };
}

export function packet(input: string, ids: string[]) {
  const current = readPolicy(input);
  if (!ids.length || new Set(ids).size !== ids.length) throw new Error('Select distinct cases explicitly');
  const sales = season();
  const rule = advise('winter').proposal;
  const examples = ids.map(id => {
    const sale = sales.find(s => s.id === id);
    if (!sale) throw new Error('Unknown case');
    return { sale, expected: observe(sale, 'legacy'), suggested: observe(sale, rule, false) };
  });
  const proposal = { version: 1, fixture: current.fixture, base: digest(input), rule };
  return {
    proposal,
    evidence: { version: 1, fixture: current.fixture, current: current.rule, examples },
    guide: [
      '# Review the reserve rule', '',
      'Compare the selected synthetic payouts and postings in evidence.json. Amounts are cents.',
      'The initial suggestion learned from January and February. It can be wrong.',
      'Edit only rule in proposal.json. Choices are none, calendar and weekday.',
      'Return that file for local preview. This packet grants no write access.',
      'The selection cannot establish full-season coverage.', '',
    ].join('\n'),
  };
}

export function preview(input: string, reply: unknown) {
  const current = readPolicy(input);
  const p = fields(reply, ['version', 'fixture', 'base', 'rule']);
  if (p.base !== digest(input)) throw new Error('Stale proposal. Export from the current policy.');
  const rule = p.rule;
  if (rule !== 'calendar' && rule !== 'none' && rule !== 'weekday') throw new Error('Unsupported correction');
  const result = compare(rule);
  return {
    reviewId: digest(JSON.stringify([p.version, p.fixture, p.base, rule, result])),
    diff: { field: 'rule', before: current.rule, after: rule },
    decision: result.decision, evaluated: result.cases, differences: result.cutoff.mismatches,
    missingHoldControl: result.control, limits: result.limits,
  };
}
