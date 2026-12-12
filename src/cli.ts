#!/usr/bin/env node
import { capture } from './commands/capture.js';
import fs from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { BUILTIN_RECIPES, getRecipeById } from './recipes/express-4-to-5-manifest.js';
import { validateRecipeManifest } from './schema/recipe.js';

export interface CliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

const HELP_TEXT = `Renewal Engine CLI (v0.1-alpha)

Usage:
  renewal list-recipes [--json]     List available migration recipes
  renewal inspect <id> [--json]     Inspect a recipe manifest and validate its contract
  renewal capture --suite <file> --url http://127.0.0.1:<port> [--out <new-file>]
    Replay trusted requests on a disposable local app. Requests can change state.
    Reports may contain response data. Only use synthetic fixtures.
  renewal --help                    Show this help message
`;

export function runCli(argv: readonly ['list-recipes' | 'inspect' | '-h' | '--help', ...string[]]): CliResult;
export function runCli(argv: readonly string[]): CliResult | Promise<CliResult>;
export function runCli(argv: readonly string[]): CliResult | Promise<CliResult> {
  if (argv.includes('--help') || argv.includes('-h')) {
    return { exitCode: 0, stdout: HELP_TEXT, stderr: '' };
  }
  if (argv[0] === 'capture') return capture(argv.slice(1));
  const args = [...argv];
  const jsonFlag = args.includes('--json');
  const positional = args.filter((a) => !a.startsWith('-'));
  const cmd = positional[0];

  const unknown = args.find(a => a.startsWith('-') && !['--json', '--help', '-h'].includes(a));
  if (unknown || args.filter(a => a === '--json').length > 1 || positional.length > (cmd === 'inspect' ? 2 : 1)) {
    return { exitCode: 2, stdout: '', stderr: 'Unexpected argument: ' + (unknown ?? args.at(-1)) + '\n' };
  }
  if (!cmd) {
    return { exitCode: 0, stdout: HELP_TEXT, stderr: '' };
  }

  if (cmd === 'list-recipes') {
    if (jsonFlag) {
      const payload = BUILTIN_RECIPES.map((r) => ({
        id: r.id,
        name: r.name,
        ecosystem: r.ecosystem,
        from: `${r.packageName}@${r.pinnedBaselineVersion}`,
        to: `${r.packageName}@${r.pinnedTargetVersion}`,
      }));
      return { exitCode: 0, stdout: `${JSON.stringify(payload, null, 2)}\n`, stderr: '' };
    }
    const lines = BUILTIN_RECIPES.map(
      (r) => `- ${r.id} (${r.ecosystem}): ${r.packageName} ${r.pinnedBaselineVersion} -> ${r.pinnedTargetVersion} — ${r.name}`,
    );
    return { exitCode: 0, stdout: `${lines.join('\n')}\n`, stderr: '' };
  }

  if (cmd === 'inspect') {
    const id = positional[1];
    if (!id) {
      return { exitCode: 1, stdout: '', stderr: 'Usage: renewal inspect <recipe-id> [--json]\n' };
    }
    const recipe = getRecipeById(id);
    if (!recipe) {
      return { exitCode: 1, stdout: '', stderr: `Unknown recipe: ${id}\n` };
    }
    const validation = validateRecipeManifest(recipe);
    if (!validation.valid) {
      return {
        exitCode: 1,
        stdout: '',
        stderr: `Invalid recipe manifest "${id}": ${validation.errors.join('; ')}\n`,
      };
    }
    if (jsonFlag) {
      return { exitCode: 0, stdout: `${JSON.stringify(recipe, null, 2)}\n`, stderr: '' };
    }
    const summary = [
      `${recipe.name} (${recipe.id})`,
      `Ecosystem: ${recipe.ecosystem} | Runtime: ${recipe.supportedRuntime}`,
      `Pinned upgrade: ${recipe.packageName}@${recipe.pinnedBaselineVersion} -> ${recipe.packageName}@${recipe.pinnedTargetVersion}`,
      `Fixture: ${recipe.fixturePath} (${recipe.fixtureLicense})`,
      `Rules: ${recipe.rules.length} | Fault checks: ${recipe.faultChecks.length}`,
      `Preserved contracts: ${recipe.preservedContracts.length} | Out of scope: ${recipe.outOfScope.length}`,
    ].join('\n');
    return { exitCode: 0, stdout: `${summary}\n`, stderr: '' };
  }

  return {
    exitCode: 1,
    stdout: '',
    stderr: `Unknown command: ${cmd}\nRun "renewal --help" for usage.\n`,
  };
}

export function isDirectExecution(
  argv1: string | undefined,
  moduleUrl: string,
): boolean {
  if (!argv1) return false;
  try {
    return fs.realpathSync(fs.existsSync(argv1) ? argv1 : argv1 + '.js') === fs.realpathSync(fileURLToPath(moduleUrl));
  } catch {
    return false;
  }
}

if (isDirectExecution(process.argv[1], import.meta.url)) {
  const args = process.argv.slice(2);
  const result = await runCli(args);
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  process.exitCode = result.exitCode;
}
