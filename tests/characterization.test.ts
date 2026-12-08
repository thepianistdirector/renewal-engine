import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { describe, expect, it } from 'vitest';
import { normalizeObservation } from '../src/harness/normalizer.js';
import {
  loadCharacterizationSuite,
  runCharacterizationSuite,
} from '../src/harness/characterization.js';

const FIXTURES_JSON = path.resolve(process.cwd(), 'fixtures/express-4-to-5/fixtures.json');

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

describe('Explicit nondeterminism normalizers', () => {
  it('normalizes valid ISO timestamps and redacts secret headers without hiding errors', () => {
    const res = normalizeObservation(
      {
        status: 200,
        headers: {
          Authorization: 'Bearer super-secret-token',
          ETag: 'W/"abc-123"',
        },
        bodyType: 'json',
        body: { status: 'ok', timestamp: '2026-12-08T14:00:00.123Z' },
      },
      [
        { kind: 'json_field_iso_timestamp', field: 'timestamp' },
        { kind: 'redact_secret_header', header: 'authorization' },
        { kind: 'header_pattern', header: 'etag', pattern: '^(?:W/)?"[^"]+"$', placeholder: '<ETAG>' },
      ],
    );

    expect(res.normalizationErrors).toEqual([]);
    expect(res.body).toEqual({ status: 'ok', timestamp: '<ISO_TIMESTAMP>' });
    expect(res.headers.authorization).toBe('<REDACTED_SECRET>');
    expect(res.headers.etag).toBe('<ETAG>');
  });

  it('reports an error instead of silently ignoring a non-ISO timestamp value', () => {
    const res = normalizeObservation(
      {
        status: 200,
        headers: {},
        bodyType: 'json',
        body: { status: 'ok', timestamp: 'not-a-timestamp' },
      },
      [{ kind: 'json_field_iso_timestamp', field: 'timestamp' }],
    );

    expect(res.normalizationErrors.length).toBe(1);
    expect(res.normalizationErrors[0]).toContain('expected ISO-8601 string');
  });
});

describe('Express 4 characterization suite (W1-T2)', () => {
  it('passes all 8 characterization cases against pinned Express 4.21.2 baseline', async () => {
    // @ts-expect-error fixture is plain ESM JS
    const { createApp } = await import('../fixtures/express-4-to-5/app.mjs');
    const express4Mod = await import('express4');
    const app = createApp(express4Mod.default);
    const { server, baseUrl } = await startServer(app);

    try {
      const suite = loadCharacterizationSuite(FIXTURES_JSON);
      const result = await runCharacterizationSuite(baseUrl, suite);
      expect(result.passed).toBe(true);
      expect(result.total).toBe(8);
      expect(result.failedCount).toBe(0);
    } finally {
      await stopServer(server);
    }
  });

  it('catches a deliberate behavioral regression (301 redirect degraded to 302)', async () => {
    const express4Mod = await import('express4');
    const express = express4Mod.default;
    const brokenApp = express();
    brokenApp.get('/legacy-redirect', (_req, res) => {
      res.redirect('/v2/items', 302);
    });
    const { server, baseUrl } = await startServer(brokenApp);

    try {
      const fullSuite = loadCharacterizationSuite(FIXTURES_JSON);
      const redirectCase = fullSuite.cases.find((c) => c.id === 'legacy-redirect-301')!;
      const result = await runCharacterizationSuite(baseUrl, {
        ...fullSuite,
        cases: [redirectCase],
      });

      expect(result.passed).toBe(false);
      expect(result.failedCount).toBe(1);
      expect(result.results[0]?.mismatches.some((m) => m.field === 'status' && m.expected === 301 && m.actual === 302)).toBe(true);
    } finally {
      await stopServer(server);
    }
  });
});
