import type { RecipeManifest } from '../schema/recipe.js';

export const express4To5Manifest: RecipeManifest = {
  id: 'express-4-to-5',
  name: 'Express 4 -> Express 5 Core HTTP Migration',
  ecosystem: 'js-ts',
  packageName: 'express',
  fromVersion: '^4.18.0',
  toVersion: '^5.1.0',
  pinnedBaselineVersion: '4.21.2',
  pinnedTargetVersion: '5.1.0',
  supportedRuntime: 'node >=22.0.0',
  fixtureLicense: 'AGPL-3.0-only (Express itself is MIT)',
  fixturePath: 'fixtures/express-4-to-5',
  preservedContracts: [
    'GET /health returns 200 JSON with status "ok" and normalized ISO timestamp',
    'GET /legacy-redirect returns HTTP 301 with Location: /v2/items',
    'GET /items/:id returns 200 JSON payload for existing items and 404 text for missing items',
    'DELETE /items/:id returns 200 JSON confirming deletion for existing items and 404 text for missing items',
    'GET /manual serves the static manual.txt payload with 200 status and matching body',
    'Unknown routes return HTTP 404 without leaking stack traces',
  ],
  intentionalChanges: [
    'Express runtime upgraded from pinned 4.21.2 to pinned 5.1.0',
    'Deprecated Express 4 signatures rewritten to Express 5 equivalents without changing observable HTTP contracts',
  ],
  outOfScope: [
    'Custom C++ native addons or Express 3 legacy middleware',
    'Automatic rewriting of req.host (surfaced for human review instead of silently changing port semantics)',
    'Dynamic or RegExp wildcard route patterns (surfaced for human review)',
    'Database schema changes, TLS termination, or multi-repository deployment ordering',
  ],
  rules: [
    {
      id: 'express5-app-del',
      pattern: 'app.del(...)',
      replacement: 'app.delete(...)',
      automated: true,
      rationale: 'app.del() was removed in Express 5; app.delete() is the canonical method.',
    },
    {
      id: 'express5-res-sendfile',
      pattern: 'res.sendfile(...)',
      replacement: 'res.sendFile(...)',
      automated: true,
      rationale: 'Lowercase res.sendfile() was removed in Express 5 in favor of res.sendFile().',
    },
    {
      id: 'express5-res-redirect-arg-order',
      pattern: 'res.redirect(url, status)',
      replacement: 'res.redirect(status, url)',
      automated: true,
      rationale: 'Express 5 removed the deprecated (url, status) signature for res.redirect().',
    },
    {
      id: 'express5-res-json-status-body',
      pattern: 'res.json(status, body)',
      replacement: 'res.status(status).json(body)',
      automated: true,
      rationale: 'Express 5 removed res.json(status, body); use res.status(status).json(body).',
    },
    {
      id: 'express5-res-send-status-body',
      pattern: 'res.send(status, body)',
      replacement: 'res.status(status).send(body)',
      automated: true,
      rationale: 'Express 5 removed res.send(status, body); use res.status(status).send(body).',
    },
  ],
  faultChecks: [
    {
      id: 'fault-wrong-redirect-status',
      description: 'Deliberately rewrite res.redirect("/v2/items", 301) to res.redirect(302, "/v2/items") instead of 301.',
      expectedFailureReason: 'Differential runner must reject candidate because GET /legacy-redirect status changed from 301 to 302.',
    },
  ],
};

export const BUILTIN_RECIPES: ReadonlyArray<RecipeManifest> = [express4To5Manifest];

export function getRecipeById(id: string): RecipeManifest | undefined {
  return BUILTIN_RECIPES.find((r) => r.id === id);
}
