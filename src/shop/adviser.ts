import { closingDate, compare, observe, season, type Sale } from './settlement.js';

const features = ['trade', 'calendarEnd', 'lastWeekday'] as const;
type Feature = typeof features[number];
type Example = { sale: Sale; hold: boolean };
type Tree = { hold: boolean } | { feature: Feature; yes: Tree; no: Tree };

function test(feature: Feature, sale: Sale) {
  if (feature === 'trade') return sale.channel === 'trade';
  return closingDate(sale.date, feature === 'lastWeekday') === sale.date;
}

function positives(rows: Example[]) {
  return rows.filter(row => row.hold).length;
}

function weightedImpurity(rows: Example[]) {
  const p = positives(rows) / rows.length;
  return 2 * p * (1 - p) * rows.length;
}

/** Learn a small binary classification tree. A tie keeps the first feature. */
export function train(rows: Example[], remaining: readonly Feature[] = features): Tree {
  if (!rows.length) throw new Error('Missing training examples');
  const count = positives(rows);
  if (count === 0 || count === rows.length) return { hold: count > 0 };
  let best: { feature: Feature; yes: Example[]; no: Example[]; score: number } | undefined;
  for (const feature of remaining) {
    const yes = rows.filter(row => test(feature, row.sale));
    const no = rows.filter(row => !test(feature, row.sale));
    if (!yes.length || !no.length) continue;
    const score = weightedImpurity(yes) + weightedImpurity(no);
    if (!best || score < best.score) best = { feature, yes, no, score };
  }
  if (!best) return { hold: count > rows.length / 2 };
  const next = remaining.filter(f => f !== best.feature);
  return { feature: best.feature, yes: train(best.yes, next), no: train(best.no, next) };
}

export function predict(tree: Tree, sale: Sale): boolean {
  if ('hold' in tree) return tree.hold;
  return predict(test(tree.feature, sale) ? tree.yes : tree.no, sale);
}

export function dependencyMap() {
  const result = compare('fallback');
  const reads = result.connected.reads;
  return {
    fixture: result.fixture,
    edges: reads.length ? [
      { from: 'settlement', to: 'closing book', evidence: reads.length, first: reads[0] },
    ] : [],
    cutoffFailures: [...new Set(result.cutoff.mismatches.map(d => d.id))],
    limits: result.limits,
  };
}

export function advise(mode: 'winter' | 'reviewed') {
  if (mode !== 'winter' && mode !== 'reviewed') throw new Error('Unknown training window');
  const sales = season().filter(s => s.cents > 0);
  const training = sales.filter(s => mode === 'reviewed' || s.date < '2024-03-01')
    .map(sale => ({ sale, hold: observe(sale, 'legacy').postings.some(p => p.account === 'reserve') }));
  const tree = train(training);
  // Confine the model to known policies. Never evaluate generated code.
  const proposal = (['none', 'calendar', 'weekday'] as const).find(rule =>
    sales.every(s => predict(tree, s) === observe(s, rule, false).postings.some(p => p.account === 'reserve')));
  if (!proposal) throw new Error('No supported policy fits the model. Review manually.');
  const replay = compare(proposal);
  return {
    fixture: replay.fixture, mode, tree, proposal, examples: training.length,
    trainingErrors: training.filter(row => predict(tree, row.sale) !== row.hold).length,
    heldOut: sales.length - training.length,
    decision: replay.decision,
    counterexamples: [...new Set(replay.cutoff.mismatches.map(d => d.id))],
    review: 'Proposal only. Check the close calendar and reserve postings with a human.',
    limits: replay.limits,
  };
}
