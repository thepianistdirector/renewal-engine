import { describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { runCli } from '../src/cli.js';
import { express4To5Manifest } from '../src/recipes/express-4-to-5-manifest.js';
import { validateRecipeManifest } from '../src/schema/recipe.js';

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

describe('Recipe manifest schema validation', () => {
  it('validates the pinned Express 4 -> 5 manifest', () => {
    const res = validateRecipeManifest(express4To5Manifest);
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('rejects a manifest missing faultChecks and pinned versions', () => {
    const invalid = {
      ...express4To5Manifest,
      pinnedBaselineVersion: '',
      faultChecks: [],
    };
    const res = validateRecipeManifest(invalid);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('pinnedBaselineVersion'))).toBe(true);
    expect(res.errors.some((e) => e.includes('faultChecks'))).toBe(true);
  });
});

describe('renewal CLI', () => {
  it('lists builtin recipes as JSON', () => {
    const result = runCli(['list-recipes', '--json']);
    expect(result.exitCode).toBe(0);
    const parsed = JSON.parse(result.stdout) as Array<{ id: string }>;
    expect(parsed.some((r) => r.id === 'express-4-to-5')).toBe(true);
  });

  it('inspects express-4-to-5 recipe cleanly', () => {
    const result = runCli(['inspect', 'express-4-to-5']);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('express@4.21.2 -> express@5.1.0');
  });

  it('returns exit code 1 on unknown recipe', () => {
    const result = runCli(['inspect', 'nonexistent-recipe']);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('Unknown recipe');
  });
});

describe('Express 4 -> 5 reference fixture (real Express runtimes)', () => {
  it('serves all baseline contracts on pinned Express 4.21.2', async () => {
    // @ts-expect-error fixture is plain ESM JS
    const { createApp } = await import('../fixtures/express-4-to-5/app.mjs');
    const express4Mod = await import('express4');
    const app = createApp(express4Mod.default);
    const { server, baseUrl } = await startServer(app);

    try {
      const health = await fetch(`${baseUrl}/health`);
      expect(health.status).toBe(200);
      const healthJson = (await health.json()) as { status: string; timestamp: string };
      expect(healthJson.status).toBe('ok');
      expect(Number.isNaN(Date.parse(healthJson.timestamp))).toBe(false);

      const redir = await fetch(`${baseUrl}/legacy-redirect`, { redirect: 'manual' });
      expect(redir.status).toBe(301);
      expect(redir.headers.get('location')).toBe('/v2/items');

      const item = await fetch(`${baseUrl}/items/42`);
      expect(item.status).toBe(200);
      expect(await item.json()).toEqual({ id: '42', name: 'Widget Alpha', active: true });

      const missing = await fetch(`${baseUrl}/items/nope`);
      expect(missing.status).toBe(404);
      expect(await missing.text()).toBe('item not found');

      const del = await fetch(`${baseUrl}/items/42`, { method: 'DELETE' });
      expect(del.status).toBe(200);
      expect(await del.json()).toEqual({ deleted: '42' });

      const manual = await fetch(`${baseUrl}/manual`);
      expect(manual.status).toBe(200);
      expect(await manual.text()).toContain('Renewal Engine Reference Fixture Manual');
    } finally {
      await stopServer(server);
    }
  });

  it('fails to initialize unmigrated Express 4 fixture on pinned Express 5.1.0', async () => {
    // @ts-expect-error fixture is plain ESM JS
    const { createApp } = await import('../fixtures/express-4-to-5/app.mjs');
    const express5Mod = await import('express5');
    expect(() => createApp(express5Mod.default)).toThrow(/app\.del is not a function/);
  });
});
