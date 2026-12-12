import { compatibilityWindow } from './window.js';
import { advise, dependencyMap } from './adviser.js';
import { rehearse, type Mode } from './checkpoint.js';
import { compare, rules, type Rule } from './settlement.js';

const operations = [
  { name: 'estate.map', description: 'List observed calls to the fictional closing book.',
    parameter: '', values: [], run: () => dependencyMap() },
  { name: 'migration.window', description: 'Check three local feed formats against three Python reader modes.',
    parameter: '', values: [], run: () => compatibilityWindow() },
  { name: 'migration.plan', description: 'Train a local shop rule and challenge it against the season.',
    parameter: 'mode', values: ['winter', 'reviewed'], run: (v: string) => advise(v as 'winter' | 'reviewed') },
  { name: 'behavior.compare', description: 'Compare connected and disconnected shop receipts.',
    parameter: 'rule', values: rules, run: (v: string) => compare(v as Rule) },
  { name: 'recovery.rehearse', description: 'Run the bundled Python batch in a disposable folder. Requires python3.',
    parameter: 'mode', values: ['calendar', 'weekday', 'interrupt'], run: (v: string) => rehearse(v as Mode) },
] as const;

export function listOperations() {
  return operations.map(({ name, description, parameter, values }) => ({
    name, description,
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: parameter ? { [parameter]: { type: 'string', enum: [...values] } } : {},
      required: parameter ? [parameter] : [],
    },
    annotations: { readOnlyHint: name !== 'recovery.rehearse' && name !== 'migration.window', destructiveHint: false, openWorldHint: false },
  }));
}

export class InvalidOperation extends Error {}

// Validate before a local batch consumes a worker slot. No fixture runs here.
function bindOperation(name: string, input: unknown) {
  const op = operations.find(o => o.name === name);
  if (!op || !input || typeof input !== 'object' || Array.isArray(input)) {
    throw new InvalidOperation('Unknown operation or invalid argument object');
  }
  const keys = Object.keys(input);
  if (!op.parameter) {
    if (keys.length) throw new InvalidOperation('Operation takes no arguments');
    return () => op.run();
  }
  const value = (input as Record<string, unknown>)[op.parameter];
  if (keys.length !== 1 || keys[0] !== op.parameter || typeof value !== 'string'
    || !op.values.some(v => v === value)) throw new InvalidOperation('Invalid shop option');
  return () => op.run(value);
}

export function prepare(name: string, input: unknown) {
  const run = bindOperation(name, input);
  return () => {
    const result = run();
    return { ...result, limits: [...result.limits] };
  };
}

export function invoke(name: string, input: unknown) {
  return prepare(name, input)();
}
