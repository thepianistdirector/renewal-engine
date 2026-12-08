# Renewal Engine Roadmap

## The Vision: End the Fear of Upgrading Software

Tens of millions of production repositories — critical open-source libraries, healthcare and financial backends, small-team SaaS products, and everyday developer tools — are frozen on dead major versions (Express 4, Pydantic v1, Zod v3, ESLint 8, SQLAlchemy 1.4, React 17/18).

They are not stuck because syntax is hard to rewrite. Codemods and coding agents can rewrite syntax in minutes. They are stuck because **nobody trusts an upgrade whose only proof is "it compiles and unit tests pass."** Every experienced team has watched a "green" upgrade silently break redirect status codes, query parsing, auth cookies, validation coercion, or async error handling in production. So teams freeze dependencies for years, pile up unpatched CVEs, lose velocity, and eventually gamble on a multi-month rewrite.

**What Renewal Engine changes for the people who use it:**
Major library and framework upgrades stop being multi-month, high-anxiety rewrites and become **routine, evidence-backed pull requests you can trust in an afternoon — running 100% locally by default on your own machine with zero code uploaded unless you explicitly opt in to a configured AI lane.**

Point `renewal` at a real repository and it will:
1. **Synthesize behavioral characterization nets** from real routes, schemas, public APIs, and recorded behavior — turning invisible runtime contracts into deterministic, replayable executable specs.
2. **Propose narrow, idempotent migrations** by pairing deterministic AST codemods with strictly bounded, opt-in AI patches for ambiguous sites — surfacing every risky pattern instead of silently guessing.
3. **Prove behavioral preservation adversarially:** Execute the old and new versions side-by-side in isolated sandboxes, compare outputs, headers, errors, and side effects with explicit nondeterminism normalizers, and **inject realistic deliberate faults ("Truth Score")** to prove the harness actually catches subtle regressions.
4. **Deliver a maintainer-grade Decision Dossier & Rollback Plan:** Exact contract coverage, hunk-level accept/reject review, PR-ready Markdown and SARIF reports, and one-command rollback guidance.

### Recorded Strategic Anchor (2026-12-08)

- **12-Month Target:** Local-first TypeScript/Node CLI + open recipe format + differential execution harness + **25+ continuously mutation-tested open-source migrations across JS/TS and Python** (scaling aggressively beyond our minimum 5+ catalog floor; owner: `2026-12-08-renewal-engine-renewal-engine-north-star-927472`, `2026-12-08-renewal-engine-renewal-engine-ambition-direct-e42e59`).
- **First Users & Contributors:** Open-source maintainers and JS/TS engineering teams first, expanding to Python as our second ecosystem (owner: `2026-12-08-renewal-engine-renewal-engine-first-users-19d64f`).
- **v0.1 Proof Gate:** An executable end-to-end CLI running one bounded real migration (e.g., Express 4->5 or Pydantic v1->v2) against differential characterization fixtures and catching a deliberately broken transformation (owner: `2026-12-08-renewal-engine-renewal-engine-first-release-p-00a521`). Director's initial v0.1 migration pick: **Express 4 -> Express 5**, with **Pydantic v1 -> v2** tracked as the first Python spec quest (`RE-Q02`).
- **Hard Guardrails (Year 1):** No automatic merging or unreviewed production migrations; no hosted SaaS uploading private source code by default; no unfocused universal day-1 language sprawl; database-schema and multi-repository migrations stay deferred until single-repository migrations are rock-solid (owner: `2026-12-08-renewal-engine-renewal-engine-out-of-scope-4ca053`).

---

## What Must Be True to Hit This 12-Month Arc

Aggressive goals demand honest engineering bottlenecks. To reach v1.0 in 12 months, four hard things must be true:
1. **Nondeterminism isolation must be rock-solid:** Auto-generated characterization suites on messy real-world repos fail if timestamps, UUIDs, ephemeral ports, or dynamic headers create flakes. Normalizers must be narrow, explicit, and reusable across recipes.
2. **Adversarial fault-injection must stay fast (<30s per recipe):** Maintainers will only run mutation-backed Truth Scores on every PR if differential execution runs locally in seconds.
3. **Authoring a new recipe must take <2 hours:** External maintainers must be able to ship a verified, mutation-tested recipe using only the documented Recipe Kit and JSON Schema — without touching engine internals.
4. **Real-world merge acceptance must exceed 70%:** Patch generation is vanity; maintainer adoption is truth. On volunteer OSS pilots, >70% of proposed PRs must merge cleanly (or after minor review) before we scale recipe volume.

---

## Full 12-Month Roadmap (Q1 -> Q4)

Milestones advance on demonstrated observable outcomes, never unverified claims.

### M0 / Launch Prep — Contributor Readiness & Governance *(Active now)*
- **What ships:** Project operating contract (`AGENTS.md`), live ledgers (`PROGRESS.md`, `BLOCKERS.md`), automated CI + cross-family `review-bound` verification, verified GNU AGPL-3.0 license detection, and 10 scoped contributor quests in `tanduna/quests.json` synced to GitHub issues (`#3`–`#10`, `#12`–`#13`).
- **What a contributor can do:** Fork or claim a `good first issue` quest on Tanduna or GitHub and land a verified PR with zero guesswork.

### Q1 (Months 1–3) — v0.1 -> v0.2: Behavioral Truth on JS/TS
**Waves W1–W3 + Open Recipe Kit v1**
- **v0.1 (`renewal` CLI + Express 4 -> 5 end-to-end proof):**
  - Pinned Express 4 -> 5 reference fixture app with explicit preserved contracts and out-of-scope rules (`T3`).
  - Deterministic HTTP characterization capture/replay harness with explicit narrow normalizers (`Date`, `ETag`, ephemeral ports, secret redaction) proven to fail on a deliberate regression (`T4`).
  - Affected-code mapper + narrow, idempotent deterministic Express 4 -> 5 recipe surfacing unsupported patterns (`req.host`, dynamic routes) for human review (`T5`, `RE-Q04`, `RE-Q05`).
  - Isolated differential execution engine (`renewal verify`) classifying expected changes, regressions, and unmeasured behavior, **catching a deliberately broken transformation**, and emitting actionable review + rollback guidance (`T6`, `RE-Q06`).
- **v0.2 (Recipe Kit v1 + 3 Flagship JS/TS Migrations):**
  - Formal JSON Schema & conformance CLI for recipe manifests rejecting unsupported semver ranges with clear diagnostics (`RE-Q03`).
  - Ship **3 real verified JS/TS recipes** end-to-end: **Express 4 -> 5**, **Zod v3 -> v4** (`RE-Q07`), and **ESLint 8 -> 9 (Flat Config)**, each with pinned fixture apps and mandatory fault-injection checks.
- **What a user can do at end of Q1:** Run `renewal verify` locally on a real Express 4, Zod v3, or ESLint 8 repo and receive a narrow, idempotent patch with side-by-side behavioral proof that catches subtle regressions.

### Q2 (Months 4–6) — v0.3 -> v0.4: Auto-Characterization, Zero-Trust Isolation & Python Ecosystem
**Wave W4 — Trustable Recipes on Private & Multi-Ecosystem Codebases**
- **Auto-Characterization Engine (`renewal discover` + `renewal capture`):**
  - Automatically scan Express/Fastify routes, TypeScript public APIs, and OpenAPI/JSON schemas to synthesize starter characterization suites with explicit nondeterminism placeholders (`RE-Q10`) — protecting legacy codebases that lack unit tests.
- **Zero-Trust Local Sandboxing:**
  - Ship opt-in rootless container isolation (`--isolation container` via Docker/Podman, `--network=none`, read-only mounts; `RE-Q08`) alongside zero-setup local child-process isolation so proprietary repos never leak data.
- **Python Ecosystem Launch (Cross-Language Runner Protocol v1):**
  - Introduce the language-agnostic stdio/JSON-RPC Runner Protocol so Renewal Engine drives non-Node runtimes cleanly without bloating the core CLI.
  - Ship flagship Python recipes: **Pydantic v1 -> v2** (seeded by `RE-Q02`) and **SQLAlchemy 1.4 -> 2.0**, executing baseline and candidate Python virtualenvs side-by-side.
- **Bounded Opt-In AI Patch Lane:**
  - When deterministic AST codemods flag an unsupported semantic site, users can opt in to a local or user-configured LLM to propose a narrow hunk — **strictly gated by the differential harness and adversarial fault check** (zero unverified AI edits ever pass, explicit data-boundary confirmation required).
- **What a user can do at end of Q2:** Run `renewal` offline on private JS/TS or Python repos with weak existing tests, auto-generate behavioral safety nets, isolate execution in containers, and review verified deterministic + bounded AI patches.

### Q3 (Months 7–9) — v0.5 -> v0.6: Adversarial Truth Score, 15+ Recipes & Real-World OSS Pilots
**Wave W6 (Phase 1) — Proven in the Wild**
- **Adversarial Sensitivity Scoring ("Truth Score"):**
  - Automatically inject 10+ realistic migration bugs per recipe (swapped redirect status codes, dropped headers, swallowed async errors, strict coercion mismatches; seeded by `RE-Q09`) and publish the characterization suite's live **Truth Score** (% of injected faults caught) directly in every verification dossier.
- **15+ Verified Ecosystem Recipes:**
  - Expand the catalog to 15+ continuously tested recipes across JS/TS and Python (adding Fastify 4->5, React Router 6->7, Vite 5->6, TypeScript 4->5, Vitest/Jest migrations, FastAPI, Django LTS, pytest/Ruff upgrades) with automated upstream regression detection when new dependency releases break a recipe.
- **25+ Volunteer Open-Source Maintainer Pilots:**
  - Run transparent pilot upgrades on 25+ consenting OSS repositories via standard PR review, publicly publishing **merge acceptance rate (>70% target), revision rate, and caught-in-the-wild regressions**.
- **Interactive Hunk Review & CI Outputs:**
  - Maintainers accept/reject individual migration hunks and re-verify in seconds, exporting PR-ready Markdown dossiers and SARIF 2.1.0 annotations (`RE-Q06`).
- **What a user can do at end of Q3:** Browse a living catalog of 15+ verified migrations where every recipe publishes its live mutation Truth Score and real OSS merge record, and integrate Renewal Engine verification directly into PR reviews.

### Q4 (Months 10–12) — v1.0 GA: Ecosystem-Scale Modernization Standard
**Wave W5 (Staged Foundations) + Wave W6 (GA Catalog)**
- **Renewal Engine v1.0 GA & 25+ Continuously Verified Recipes:**
  - Freeze Recipe Format v1 and Cross-Language Runner Protocol v1 (unlocking community adapters for Go, Rust, Ruby, and an OpenRewrite JVM bridge without diluting core JS/TS + Python quality).
- **Zero-CVE Legacy Rescue (`renewal audit`):**
  - Map vulnerable and end-of-life dependencies straight to verified, behavior-preserving upgrade recipes, turning security vulnerability backlogs into verified upgrade PRs in minutes.
- **Multi-Step Upgrade Graphs & Staged Compatibility Protocol:**
  - Chain multi-major single-repo upgrades safely (e.g., Node 18->22 + Express 4->5 + ESLint 8->9) as ordered, independently verifiable checkpoints with instant rollback between steps.
  - Once single-repo v1.0 is proven, publish the **Wave W5 Staged Multi-Repo Ordering & Data-Recovery Protocol** for connected services and bounded schema rehearsals (separating source rollback from irreversible data loss).
- **What a user can do at end of Year 1:** Keep entire JS/TS and Python codebases continuously modern and CVE-free — turning dreaded annual "migration quarters" into routine, adversarially verified afternoon PRs.

---

See [tanduna/quests.json](tanduna/quests.json) and [GitHub quest issues](https://github.com/thepianistdirector/renewal-engine/issues?q=is%3Aissue+is%3Aopen+label%3Aquest) to pick up a small, well-scoped quest that ladders directly into this roadmap, and [PROGRESS.md](PROGRESS.md) for live build status.
