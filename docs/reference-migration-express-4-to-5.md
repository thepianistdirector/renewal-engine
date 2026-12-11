# Reference Migration Specification: Express 4 -> Express 5 (W1-T1)

This document defines the pinned v0.1 reference migration for Renewal Engine (`express-4-to-5`).

## 1. Pinned versions & licensing

| Attribute | Value |
| --- | --- |
| Ecosystem | JavaScript / TypeScript (`node >=22.0.0`) |
| Baseline dependency | `express@4.21.2` (aliased as `express4` in `package.json`, MIT license) |
| Target dependency | `express@5.1.0` (aliased as `express5` in `package.json`, MIT license) |
| Fixture source | `fixtures/express-4-to-5/app.mjs`, `server.mjs`, `manual.txt` (pinned Git tree: `88146b9e4490fd7a979de728c9869bfd1f3bd0a8`) |
| Fixture license | GNU AGPL-3.0-only (repository license) |
| External network required | None (`127.0.0.1:0` ephemeral loopback only) |

## 2. Migration objective

Upgrade a self-contained Express 4 HTTP service (`fixtures/express-4-to-5/app.mjs`) to Express 5 by rewriting removed Express 4 APIs to their canonical Express 5 replacements while proving observable HTTP behavior is preserved:

1. `app.del(...)` -> `app.delete(...)`
2. `res.sendfile(...)` -> `res.sendFile(...)`
3. `res.redirect(url, status)` -> `res.redirect(status, url)`
4. `res.json(status, body)` -> `res.status(status).json(body)`
5. `res.send(status, body)` -> `res.status(status).send(body)`

## 3. Contracts that must remain stable

- `GET /health`: HTTP `200`, `application/json`, `{ status: "ok", timestamp: <ISO-8601> }` (timestamp normalized explicitly in characterization tests).
- `GET /legacy-redirect`: HTTP `301`, `Location: /v2/items`.
- `GET /items/42`: HTTP `200`, `application/json`, `{ id: "42", name: "Widget Alpha", active: true }`.
- `GET /items/missing`: HTTP `404`, body `"item not found"`.
- `DELETE /items/42`: HTTP `200`, `application/json`, `{ deleted: "42" }`.
- `DELETE /items/missing`: HTTP `404`, body `"item not found"`.
- `GET /manual`: HTTP `200`, body matching `fixtures/express-4-to-5/manual.txt`.
- `GET /does-not-exist`: HTTP `404`, body `"not found"`.

## 4. Intentional changes

- Runtime package changes from `express@4.21.2` to `express@5.1.0`.
- Deprecated Express 4 call sites in `app.mjs` are replaced with Express 5 equivalents without changing external HTTP contracts.

## 5. Explicitly out of scope

- Automatic rewriting of `req.host` (whose port semantics changed in Express 5 — tracked for detection/human review in `RE-Q64`).
- Dynamic or RegExp wildcard routes (tracked for manual-review surfacing in `RE-Q62`).
- Database schemas, external HTTP dependencies, or multi-repository deployment ordering.

## 6. Deliberate fault-sensitivity check

A differential verification harness passes only if it also **rejects** a deliberately wrong transformation:
- **Fault ID `fault-wrong-redirect-status`:** Rewrite `res.redirect('/v2/items', 301)` to `res.redirect(302, '/v2/items')`.
- **Why this matters:** The candidate builds and boots cleanly on Express 5, yet breaks the HTTP 301 permanent redirect contract. The differential runner must detect and fail on the `301 -> 302` regression.

## 7. Review and recovery drill

In the [quickstart](../README.md#try-the-example), inspect the first response without following redirects. Keep the destination fixed at `/v2/items`. A swap to `res.redirect(301, '/v2/items')` should preserve permanence. A 302 can reach the same page while changing how clients remember the move. Removing this probe must leave the comparison inconclusive.

Work on a disposable copy. Save the original source bytes, lockfile and Express alias before transforming. After either a failed check or an interrupted edit, stop the candidate, restore those bytes and the Express 4 alias, verify the original hashes and replay the eight requests. Discard a partial copy if its state is uncertain. Never reset an unrelated working tree.

The fixture only acknowledges DELETE. It has no persistent store. Restoring source cannot recover data. Authentication, proxy behavior, remote calls, performance, unlisted headers and other inputs remain unmeasured.
