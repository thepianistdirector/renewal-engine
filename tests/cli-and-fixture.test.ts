import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { describe, expect, it } from 'vitest';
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

  it.each([
    ['pinnedBaselineVersion', 'latest'],
    ['pinnedTargetVersion', '^5.1.0'],
    ['pinnedTargetVersion', '~5.1.0'],
    ['pinnedBaselineVersion', '4.x'],
    ['pinnedTargetVersion', '>=5.0.0'],
    ['pinnedBaselineVersion', '4.21'],
  ])('rejects floating %s value %s', (field, value) => {
    const res = validateRecipeManifest({ ...express4To5Manifest, [field]: value });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes(field) && e.includes('exact'))).toBe(true);
  });

  it('applies SemVer 2.0.0 prerelease rules to js-ts pins', () => {
    for (const ok of ['1.2.3-01a', '1.2.3-rc.1+build.5', '0.0.0-alpha.0']) {
      expect(validateRecipeManifest({ ...express4To5Manifest, pinnedTargetVersion: ok }).valid).toBe(true);
    }
    const leadingZero = validateRecipeManifest({ ...express4To5Manifest, pinnedTargetVersion: '1.2.3-01' });
    expect(leadingZero.valid).toBe(false);
    expect(leadingZero.errors.some((e) => e.includes('pinnedTargetVersion'))).toBe(true);
  });

  it('accepts PEP 440 implicit and explicit post-release spellings for python', () => {
    for (const ok of ['1.0-1', '1.0.post1', '2.0.0rc1', '1.0.dev3']) {
      const res = validateRecipeManifest({
        ...express4To5Manifest,
        ecosystem: 'python',
        pinnedBaselineVersion: '1.10.13',
        pinnedTargetVersion: ok,
      });
      expect(res.errors).toEqual([]);
    }
    for (const bad of ['2.*', '>=2.0', '1.0+local']) {
      const res = validateRecipeManifest({
        ...express4To5Manifest,
        ecosystem: 'python',
        pinnedBaselineVersion: '1.10.13',
        pinnedTargetVersion: bad,
      });
      expect(res.valid).toBe(false);
    }
  });

  it('accepts exact PEP 440 pins for python and rejects specifiers', () => {
    const python = {
      ...express4To5Manifest,
      ecosystem: 'python',
      pinnedBaselineVersion: '1.10.13',
      pinnedTargetVersion: '2.5.0rc1',
    };
    expect(validateRecipeManifest(python).valid).toBe(true);
    const floating = validateRecipeManifest({ ...python, pinnedTargetVersion: '~=2.5' });
    expect(floating.valid).toBe(false);
    expect(floating.errors.some((e) => e.includes('pinnedTargetVersion'))).toBe(true);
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

  it('executes built dist/cli.js cleanly when invoked via a symlink (npm/npx bin path)', () => {
    const distCli = path.resolve(process.cwd(), 'dist/cli.js');
    expect(fs.existsSync(distCli)).toBe(true);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'renewal-bin-symlink-'));
    try {
      const symlinkPath = path.join(tmpDir, 'renewal');
      fs.symlinkSync(distCli, symlinkPath);
      const output = execFileSync(process.execPath, [symlinkPath, '--help'], {
        encoding: 'utf8',
      });
      expect(output).toContain('Renewal Engine CLI');
      expect(output).toContain('renewal inspect <id>');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Express 4 -> 5 reference fixture (real Express runtimes)', () => {
  it('serves all 8 documented baseline contracts on pinned Express 4.21.2', async () => {
    const { createApp } = await import('../fixtures/express-4-to-5/app.mjs');
    const express4Mod = await import('express4');
    const app = createApp(express4Mod.default);
    const { server, baseUrl } = await startServer(app);
    const expectedManual = fs.readFileSync(
      path.resolve(process.cwd(), 'fixtures/express-4-to-5/manual.txt'),
      'utf8',
    );

    try {
      const health = await fetch(`${baseUrl}/health`);
      expect(health.status).toBe(200);
      expect(health.headers.get('content-type')).toBe('application/json; charset=utf-8');
      const healthJson = (await health.json()) as { status: string; timestamp: string };
      expect(healthJson.status).toBe('ok');
      expect(healthJson.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
      expect(new Date(healthJson.timestamp).toISOString()).toBe(healthJson.timestamp);

      const redir = await fetch(`${baseUrl}/legacy-redirect`, { redirect: 'manual' });
      expect(redir.status).toBe(301);
      expect(redir.headers.get('location')).toBe('/v2/items');

      const item = await fetch(`${baseUrl}/items/42`);
      expect(item.status).toBe(200);
      expect(item.headers.get('content-type')).toBe('application/json; charset=utf-8');
      expect(await item.json()).toEqual({ id: '42', name: 'Widget Alpha', active: true });

      const missing = await fetch(`${baseUrl}/items/missing`);
      expect(missing.status).toBe(404);
      expect(await missing.text()).toBe('item not found');

      const del = await fetch(`${baseUrl}/items/42`, { method: 'DELETE' });
      expect(del.status).toBe(200);
      expect(del.headers.get('content-type')).toBe('application/json; charset=utf-8');
      expect(await del.json()).toEqual({ deleted: '42' });

      const delMissing = await fetch(`${baseUrl}/items/missing`, { method: 'DELETE' });
      expect(delMissing.status).toBe(404);
      expect(await delMissing.text()).toBe('item not found');

      const manual = await fetch(`${baseUrl}/manual`);
      expect(manual.status).toBe(200);
      expect(await manual.text()).toBe(expectedManual);

      const unknown = await fetch(`${baseUrl}/does-not-exist`);
      expect(unknown.status).toBe(404);
      expect(await unknown.text()).toBe('not found');
    } finally {
      await stopServer(server);
    }
  });

  it('fails to initialize unmigrated Express 4 fixture on pinned Express 5.1.0', async () => {
    const { createApp } = await import('../fixtures/express-4-to-5/app.mjs');
    const express5Mod = await import('express5');
    expect(() => createApp(express5Mod.default)).toThrow(/app\.del is not a function/);
  });
});
