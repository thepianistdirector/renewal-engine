# Renewal Engine Roadmap

Renewal Engine helps software ecosystems modernize aging libraries, frameworks, and business-critical applications without silently losing behavior people rely on.

## 12-Month North Star

Ship a **local-first TypeScript/Node CLI**, an **open migration recipe format**, and a **differential execution harness** backed by an initial catalog of **5+ real, verified open-source migrations** (owner: `2026-12-08-renewal-engine-renewal-engine-north-star-927472`).

- **Primary users & contributors:** Open-source maintainers and JS/TS engineering teams first, expanding to Python as our second ecosystem (owner: `2026-12-08-renewal-engine-renewal-engine-first-users-19d64f`).
- **What v0.1 must prove:** An executable end-to-end CLI running one bounded real migration (e.g., Express 4 -> 5 or Pydantic v1 -> v2) against differential characterization fixtures and catching a deliberately broken transformation (owner: `2026-12-08-renewal-engine-renewal-engine-first-release-p-00a521`). For the initial v0.1 build, the project selects **Express 4 -> Express 5** as the first JS/TS reference migration and tracks **Pydantic v1 -> v2** as the first Python specification quest (`RE-Q02`).
- **Explicitly out of scope in Year 1:** Automatic merging or unreviewed production migrations, hosted SaaS that uploads private source code by default, universal day-1 language support, and database-schema or multi-repository migrations until single-repository migrations are proven (owner: `2026-12-08-renewal-engine-renewal-engine-out-of-scope-4ca053`).

Milestones advance by demonstrated observable outcomes, not calendar promises.

---

## Milestones

### M0 / Prep — Contributor Readiness & Governance *(In progress)*
**Observable outcomes:**
- Repository has an active operating contract (`AGENTS.md`), progress/blocker ledgers (`PROGRESS.md`, `BLOCKERS.md`), automated CI checks, and cross-family `review-bound` verification.
- `tanduna/quests.json` publishes 8 well-scoped, schema-validated contributor quests synced with GitHub `quest` / `good first issue` issues.
- `LICENSE` is verified as GNU AGPL-3.0 by GitHub (`spdx_id: AGPL-3.0`).

### W1 — Know What Must Survive *(Target: v0.1)*
**Observable outcomes:**
- **W1-T1:** A pinned Express 4 -> 5 reference fixture application and migration boundary document specifying licensing, exact baseline/target versions, preserved contracts, and explicit non-goals.
- **W1-T2:** Deterministic HTTP characterization fixtures with explicit, narrow nondeterministic normalizers (dates, dynamic headers, ephemeral ports) that pass on the baseline and fail on a deliberate behavioral regression.
- **Community expansion:** Edge-case Express fixtures (`RE-Q01`) and second-ecosystem specification for Python Pydantic v1 -> v2 (`RE-Q02`).

### W2 — Understand and Propose a Narrow Change *(Target: v0.1)*
**Observable outcomes:**
- **W2-T1:** An affected-code mapper that links call sites and configurations (`app.del`, `res.sendfile`, `res.redirect(url, status)`, `res.send(status, body)`, `res.json(status, body)`, wildcard routes) to specific Express 5 migration rules and surfaces unsupported patterns for human review.
- **W2-T2:** A deterministic Express 4 -> 5 recipe producing narrow, reviewable patches without unrelated rewrites, proven idempotent (or returning an explicit already-migrated refusal) on repeated runs.
- **Community expansion:** `req.host` port-change detection (`RE-Q04`) and wildcard route codemod (`RE-Q05`).

### W3 — Compare Behavior, Including Failures *(Target: v0.1 release gate)*
**Observable outcomes:**
- **W3-T1:** Differential execution engine running baseline (Express 4) and candidate (transformed Express 5) in isolated processes against the characterization suite, classifying expected changes, regressions, and unmeasured behavior — and proving a deliberately broken transformation is rejected.
- **W3-T2:** Actionable maintainer review and rollback report delivered via `renewal verify`, including exact diffs, affected contracts, reproduction commands, and source rollback steps.
- **Community expansion:** Markdown PR summary and SARIF report exporters (`RE-Q06`).

### W4 — Recipes Other Maintainers Can Trust *(Target: v0.2)*
**Observable outcomes:**
- Formal JSON Schema and validation CLI for recipe manifests (`RE-Q03`), rejecting unsupported version ranges with explicit reasons.
- A second complete JS/TS migration recipe (e.g., Zod v3 -> v4, `RE-Q07`) and first Python recipe (Pydantic v1 -> v2) authored solely through documented recipe interfaces.
- Local-first and private-code execution packaging with optional container isolation (`RE-Q08`) and explicit data-boundary opt-in for any optional AI-assisted patch step.

### W5 — Modernize Connected Systems Carefully *(Deferred until W1–W4 single-repo proof)*
**Observable outcomes:**
- Staged migration ordering and compatibility windows across separately deployed components, rejecting unsafe orderings.
- Bounded schema-change rehearsal with backup, interrupted-transition recovery, and clear separation between source rollback and data restoration.

### W6 — An Ecosystem That Stays Maintainable *(Target: 12-month catalog)*
**Observable outcomes:**
- 5+ real verified open-source migrations piloted on volunteer repositories through standard maintainer PR review, recording accepted, rejected, and revised patches honestly.
- Automated catalog regression checks catching upstream dependency changes that invalidate existing recipes, with visible last-verified versions and known gaps.

---

See [tanduna/quests.json](tanduna/quests.json) and [GitHub quest issues](https://github.com/thepianistdirector/renewal-engine/issues?q=is%3Aissue+is%3Aopen+label%3Aquest) for pick-up-ready tasks, and [PROGRESS.md](PROGRESS.md) for live status.
