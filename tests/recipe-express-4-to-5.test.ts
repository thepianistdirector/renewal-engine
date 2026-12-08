import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  applyExpress4To5Recipe,
  mapExpress4To5,
} from '../src/recipes/express-4-to-5-recipe.js';

const FIXTURE_APP_PATH = path.resolve(process.cwd(), 'fixtures/express-4-to-5/app.mjs');
const FIXTURE_MANUAL_PATH = path.resolve(process.cwd(), 'fixtures/express-4-to-5/manual.txt');

async function startServer(app: { listen: (port: number, host: string, cb: () => void) => Server }) {
  return await new Promise<{ server: Server; baseUrl: string }>((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo | null;
      if (!addr) {
        reject(new Error('No address bound'));
        return;
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
    server.on('error', reject);
  });
}

async function stopServer(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

describe('Express 4 -> 5 mapper and deterministic recipe (W2-T1, W2-T2)', () => {
  it('maps all Express 4 call sites in fixtures/express-4-to-5/app.mjs and preserves comments/strings', () => {
    const source = fs.readFileSync(FIXTURE_APP_PATH, 'utf8');
    const mapped = mapExpress4To5(FIXTURE_APP_PATH, source);

    const ruleIds = new Set(mapped.edits.map((e) => e.ruleId));
    expect(ruleIds.has('express5-app-del')).toBe(true);
    expect(ruleIds.has('express5-res-sendfile')).toBe(true);
    expect(ruleIds.has('express5-res-redirect-arg-order')).toBe(true);
    expect(ruleIds.has('express5-res-json-status-body')).toBe(true);
    expect(ruleIds.has('express5-res-send-status-body')).toBe(true);
    expect(mapped.edits.length).toBe(9);
  });

  it('never rewrites comments or string literals mentioning legacy APIs', () => {
    const source = [
      '// Keep note: app.del("/x", fn) and res.sendfile("a") and res.redirect("/a", 301)',
      'const doc = "res.json(200, { ok: true }) and res.send(404, \'nope\')";',
      'export const intact = doc;',
      '',
    ].join('\n');

    const result = applyExpress4To5Recipe('sample.js', source);
    expect(result.changed).toBe(false);
    expect(result.alreadyMigrated).toBe(true);
    expect(result.editsApplied).toEqual([]);
    expect(result.transformedSource).toBe(source);
  });

  it('surfaces unsupported patterns (req.host, wildcard routes, dynamic redirect) for human review', () => {
    const source = [
      'export function register(app) {',
      '  app.get("/host", (req, res) => {',
      '    res.status(200).send(req.host);',
      '  });',
      '  app.get("*", (_req, res) => {',
      '    res.status(404).send("catch-all");',
      '  });',
      '  app.get("/dyn", (_req, res) => {',
      '    res.redirect(targetUrl, statusCode);',
      '  });',
      '}',
      '',
    ].join('\n');

    const result = applyExpress4To5Recipe('unsupported.js', source);
    expect(result.changed).toBe(false);
    expect(result.editsApplied).toEqual([]);
    const reasons = result.manualReview.map((m) => m.ruleId);
    expect(reasons).toContain('express5-req-host-port-change');
    expect(reasons).toContain('express5-wildcard-route');
    expect(reasons).toContain('express5-res-redirect-dynamic');
  });

  it('is strictly idempotent on repeated application (second run produces zero edits)', () => {
    const source = fs.readFileSync(FIXTURE_APP_PATH, 'utf8');
    const first = applyExpress4To5Recipe(FIXTURE_APP_PATH, source);
    expect(first.changed).toBe(true);
    expect(first.alreadyMigrated).toBe(false);
    expect(first.editsApplied.length).toBe(9);

    const second = applyExpress4To5Recipe(FIXTURE_APP_PATH, first.transformedSource);
    expect(second.changed).toBe(false);
    expect(second.alreadyMigrated).toBe(true);
    expect(second.editsApplied).toEqual([]);
    expect(second.transformedSource).toBe(first.transformedSource);
  });

  it('migrates fixtures/express-4-to-5/app.mjs so it boots and serves cleanly on real Express 5.1.0', async () => {
    const source = fs.readFileSync(FIXTURE_APP_PATH, 'utf8');
    const transformed = applyExpress4To5Recipe(FIXTURE_APP_PATH, source);
    expect(transformed.changed).toBe(true);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'renewal-t5-'));
    try {
      const migratedAppPath = path.join(tmpDir, 'app.mjs');
      fs.writeFileSync(migratedAppPath, transformed.transformedSource, 'utf8');
      fs.copyFileSync(FIXTURE_MANUAL_PATH, path.join(tmpDir, 'manual.txt'));

      const mod = (await import(pathToFileURL(migratedAppPath).href)) as {
        createApp: (factory: unknown) => {
          listen: (port: number, host: string, cb: () => void) => Server;
        };
      };
      const express5Mod = await import('express5');
      const app = mod.createApp(express5Mod.default);
      const { server, baseUrl } = await startServer(app);

      try {
        const redir = await fetch(`${baseUrl}/legacy-redirect`, { redirect: 'manual' });
        expect(redir.status).toBe(301);
        expect(redir.headers.get('location')).toBe('/v2/items');

        const del = await fetch(`${baseUrl}/items/42`, { method: 'DELETE' });
        expect(del.status).toBe(200);
        expect(await del.json()).toEqual({ deleted: '42' });

        const manual = await fetch(`${baseUrl}/manual`);
        expect(manual.status).toBe(200);
        expect(await manual.text()).toContain('Renewal Engine Reference Fixture Manual');
      } finally {
        await stopServer(server);
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('supports faultMode="wrong-redirect-status" to deliberately inject a 301 -> 302 regression', () => {
    const source = fs.readFileSync(FIXTURE_APP_PATH, 'utf8');
    const faulty = applyExpress4To5Recipe(FIXTURE_APP_PATH, source, {
      faultMode: 'wrong-redirect-status',
    });
    expect(faulty.transformedSource).toContain("res.redirect(302, '/v2/items')");
    expect(faulty.transformedSource).not.toContain("res.redirect(301, '/v2/items')");
  });
});
