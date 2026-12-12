import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { replaySuite } from './harness/replay.js';
import { parseSuite, type RecordedCase, type Suite } from './harness/suite.js';

const require = createRequire(import.meta.url);
const fixture = new URL('../fixtures/express-4-to-5/', import.meta.url);
const hash = (data: string) => createHash('sha256').update(data).digest('hex');

function pinned(file: string, digest: string) {
  const data = readFileSync(new URL(file, fixture), 'utf8');
  if (hash(data) !== digest) throw new Error('Unrecognized reference bytes: ' + file);
  return data;
}

// Only apply these literal substitutions to the hash-pinned reference app.
function upgrade(source: string) {
  return source
    .replaceAll('app.del(', 'app.delete(')
    .replaceAll('res.sendfile(', 'res.sendFile(')
    .replaceAll("res.redirect('/v2/items', 301)", "res.redirect(301, '/v2/items')")
    .replaceAll('res.json(200, ', 'res.status(200).json(')
    .replaceAll('res.send(404, ', 'res.status(404).send(');
}

function showPatch(before: string, after: string) {
  const lines = before.split('\n');
  after.split('\n').forEach((line, i) => {
    if (line !== lines[i]) console.log(`app.mjs:${i + 1}\n-${lines[i]}\n+${line}`);
  });
}

function recording(manual: string): Suite {
  function probe(id: string, path: string, status: number, body: unknown, method = 'GET'): RecordedCase {
    const json = typeof body !== 'string';
    return {
      id, path, method, description: method + ' ' + path,
      expected: {
        status, body, bodyType: json ? 'json' : 'text',
        headers: json ? { 'content-type': 'application/json; charset=utf-8' } : {},
      },
    };
  }
  const health = probe('health', '/health', 200, { status: 'ok', timestamp: '<iso>' });
  health.normalizers = [{ kind: 'iso', field: 'timestamp' }];
  const redirect = probe('redirect', '/legacy-redirect', 301, 'Moved Permanently. Redirecting to /v2/items');
  redirect.headers = { accept: 'text/plain' };
  redirect.expected.headers.location = '/v2/items';
  return parseSuite({
    schemaVersion: 1, recipeId: 'express-4-to-5', capturedFrom: 'express@4.21.2',
    cases: [
      health, redirect,
      probe('item', '/items/42', 200, { id: '42', name: 'Widget Alpha', active: true }),
      probe('missing', '/items/missing', 404, 'item not found'),
      probe('delete', '/items/42', 200, { deleted: '42' }, 'DELETE'),
      probe('delete-missing', '/items/missing', 404, 'item not found', 'DELETE'),
      probe('manual', '/manual', 200, manual),
      probe('unknown', '/does-not-exist', 404, 'not found'),
    ],
  });
}

type Version = '4.21.2' | '5.1.0';

function launcher(version: Version) {
  const alias = version === '4.21.2' ? 'express4' : 'express5';
  const pkg = require(alias + '/package.json');
  if (pkg.name !== 'express' || pkg.version !== version) throw new Error('Wrong Express version');
  const entry = pathToFileURL(require.resolve(alias)).href;
  return `import express from ${JSON.stringify(entry)};
import { createApp } from './app.mjs';
const server = createApp(express).listen(0, '127.0.0.1', () => {
  process.send(server.address().port);
});
process.on('disconnect', () => server.close());
`;
}

async function run(dir: string, stage: string, version: Version, suite: Suite) {
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: dir, env: {}, stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  });
  const closed = once(child, 'close');
  const timer = setTimeout(() => child.kill('SIGKILL'), 8000);
  try {
    const port = await Promise.race([
      once(child, 'message').then(([value]) => value),
      closed.then(() => { throw new Error(stage + ' failed to start'); }),
    ]);
    if (!Number.isInteger(port)) throw new Error('Invalid server port');
    const results = await replaySuite('http://127.0.0.1:' + port, suite);
    const matches = results.filter(r => r.mismatches.length === 0).length;
    console.log(`${stage} ${version}: ${matches}/${results.length}`);
    return results.flatMap(r => r.mismatches.map(m => ({ id: r.id, ...m })));
  } finally {
    child.kill('SIGTERM');
    try { await closed; } finally { clearTimeout(timer); }
  }
}

async function rehearse(mode: string) {
  const original = pinned('app.mjs', '1bf06168f9b7ae01e173d839c98af434ba925362c39e21f61b288c4f75ebcdd5');
  const manual = pinned('manual.txt', '7f5b409fbb002801b7afee40bf42b042aa1b785b6a1471a3e6bbb5b49334f392');
  const suite = recording(manual);
  const baseline = launcher('4.21.2');
  const target = launcher('5.1.0');
  const dir = mkdtempSync(join(tmpdir(), 'renewal-'));
  const app = join(dir, 'app.mjs');
  const server = join(dir, 'server.mjs');
  function restore() {
    writeFileSync(app, original);
    writeFileSync(server, baseline);
    writeFileSync(join(dir, 'manual.txt'), manual);
    for (const [file, saved] of [[app, original], [server, baseline], [join(dir, 'manual.txt'), manual]] as const) {
      if (hash(readFileSync(file, 'utf8')) !== hash(saved)) throw new Error('Restore failed');
    }
  }

  try {
    restore();
    if ((await run(dir, 'Baseline', '4.21.2', suite)).length) throw new Error('Baseline mismatch');
    const clean = upgrade(original);
    if (upgrade(clean) !== clean) throw new Error('Unstable second patch');
    console.log('Second pass: no changes');
    const broken = clean.replace('res.redirect(301,', 'res.redirect(302,');
    const candidate = mode === '--broken' ? broken : clean;
    showPatch(original, candidate);
    writeFileSync(app, candidate);
    if (mode === '--interrupt') throw new Error('Interrupted before boot');
    writeFileSync(server, target);
    const measured = mode === '--omit-redirect'
      ? { ...suite, cases: suite.cases.filter(c => c.id !== 'redirect') } : suite;
    const differences = await run(dir, 'Candidate', '5.1.0', measured);
    const incomplete = differences.find(d => d.incomplete);
    if (incomplete) throw new Error('Candidate ' + incomplete.id + ' ' + incomplete.field);
    for (const d of differences) {
      console.log(`REGRESSION ${d.id} ${d.field} ${d.expected} -> ${d.actual}`);
    }
    if (differences.length) return 1;

    writeFileSync(app, broken);
    const faults = await run(dir, 'Negative control', '5.1.0', measured);
    const detected = faults.some(d => d.id === 'redirect' && d.field === 'status'
      && d.expected === 301 && d.actual === 302);
    if (!detected || faults.some(d => d.incomplete || d.id !== 'redirect' || !['status', 'body'].includes(d.field))) {
      throw new Error('Missing or unexpected fault signal');
    }
    console.log('CAUGHT redirect status 301 -> 302');
    return 0;
  } finally {
    try {
      restore();
      console.log('Restored source, manual and Express 4 launcher hashes');
      if ((await run(dir, 'Rollback', '4.21.2', suite)).length) throw new Error('Rollback mismatch');
    } finally {
      rmSync(dir, { recursive: true });
      console.log('Unmeasured: persistence, auth, cookies, async failures, timing, unlisted headers and inputs');
    }
  }
}

const [mode = '', ...extra] = process.argv.slice(2);
try {
  if (extra.length || !['', '--broken', '--interrupt', '--omit-redirect'].includes(mode)) {
    throw new Error('Usage: node dist/demo.js [--broken|--interrupt|--omit-redirect]');
  }
  process.exitCode = await rehearse(mode);
} catch (e) {
  console.log('INCONCLUSIVE: ' + (e instanceof Error ? e.message : 'failed rehearsal'));
  process.exitCode = 2;
}
