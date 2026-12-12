import { isDeepStrictEqual } from 'node:util';

export const rules = ['fallback', 'none', 'calendar', 'weekday'] as const;
export type Rule = typeof rules[number];
export interface Sale {
  id: string;
  date: string;
  channel: 'trade' | 'retail';
  cents: number;
}
export interface Receipt {
  paid: number | null;
  error: 'INVALID_AMOUNT' | 'BOOK_UNAVAILABLE' | null;
  postings: { account: 'bank' | 'reserve'; cents: number }[];
}
export const limits = ['holidays', 'other seasons', 'real bank writes', 'availability', 'other dependency paths'];

// Fictional Q1 2024 shop, revision 1. One valid sale per channel per day.
export function season(): Sale[] {
  const sales: Sale[] = [];
  for (let day = 1; day <= 91; day++) {
    const date = new Date(Date.UTC(2024, 0, day)).toISOString().slice(0, 10);
    for (const channel of ['trade', 'retail'] as const) {
      sales.push({ id: date + '/' + channel, date, channel, cents: 10000 + day });
    }
  }
  for (const date of ['2024-01-31', '2024-02-29', '2024-03-29']) {
    sales.push({ id: date + '/invalid', date, channel: 'trade', cents: -1 });
  }
  return sales;
}

export function closingDate(date: string, weekdaysOnly: boolean) {
  const end = new Date(date + 'T00:00:00Z');
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  if (weekdaysOnly) {
    while ([6, 0].includes(end.getUTCDay())) end.setUTCDate(end.getUTCDate() - 1);
  }
  return end.toISOString().slice(0, 10);
}

// Approved reference book. The replacement must infer its own calendar.
function legacyHold(date: string) {
  return ['2024-01-31', '2024-02-29', '2024-03-29'].includes(date) ? 250 : 0;
}

export function observe(sale: Sale, rule: Rule | 'legacy', book = true, reads: string[] = []): Receipt {
  if (sale.cents <= 0) return { paid: null, error: 'INVALID_AMOUNT', postings: [] };
  let held = 0;
  if (sale.channel === 'trade') {
    if (rule === 'legacy') held = legacyHold(sale.date);
    if (rule === 'fallback' && Number(sale.date.slice(-2)) >= 26) {
      reads.push(sale.id);
      if (!book) return { paid: null, error: 'BOOK_UNAVAILABLE', postings: [] };
      held = legacyHold(sale.date);
    }
    if ((rule === 'calendar' || rule === 'weekday') && closingDate(sale.date, rule === 'weekday') === sale.date) {
      held = 250;
    }
  }
  held = Math.min(held, sale.cents);
  const paid = sale.cents - held;
  const postings: Receipt['postings'] = [{ account: 'bank', cents: paid }];
  if (held) postings.push({ account: 'reserve', cents: held });
  return { paid, error: null, postings };
}

export function reconcile(id: string, expected: Receipt, actual: Receipt) {
  return (['paid', 'error', 'postings'] as const)
    .filter(field => !isDeepStrictEqual(expected[field], actual[field]))
    .map(field => ({ id, field, expected: expected[field], actual: actual[field] }));
}

export function compare(rule: Rule, cases = season()) {
  if (!rules.includes(rule)) throw new Error('Unknown settlement rule');
  const ids = new Set(cases.map(s => s.id));
  if (ids.size !== cases.length) throw new Error('Repeated transaction');
  const reference = cases.map(sale => observe(sale, 'legacy'));
  function run(candidate: Rule, book: boolean) {
    const reads: string[] = [];
    const mismatches = cases.flatMap((sale, i) =>
      reconcile(sale.id, reference[i]!, observe(sale, candidate, book, reads)));
    return { reads, mismatches };
  }
  const connected = run(rule, true);
  const cutoff = run(rule, false);
  const control = [...new Set(run('none', false).mismatches.map(d => d.id))];
  const blocked = [connected, cutoff].some(r => r.reads.length || r.mismatches.length);
  const sensitive = isDeepStrictEqual(control, ['2024-01-31/trade', '2024-02-29/trade', '2024-03-29/trade']);
  const decision = blocked ? 'blocked' : sensitive && isDeepStrictEqual(cases, season())
    ? 'matched' : 'inconclusive';
  return { fixture: 'shop/1', rule, cases: cases.length, connected, cutoff, control, decision, limits };
}
