# Renewal Engine — Agent & Maintainer Operating Contract

Renewal Engine is an open-source (AGPL-3.0) modernization engine that helps software ecosystems upgrade dependencies and frameworks without silently losing behavior people rely on.

## Recorded owner decisions (`scope: project:renewal-engine`)

All strategic boundaries below were confirmed by Lucas on 2026-12-08:

- **12-month north star** (`owner: 2026-12-08-renewal-engine-renewal-engine-north-star-927472`): A local TypeScript/Node CLI with an open recipe format, a differential execution harness, and an initial catalog of 5+ real verified open-source migrations.
- **First users & contributors** (`owner: 2026-12-08-renewal-engine-renewal-engine-first-users-19d64f`): Open-source maintainers and JS/TS engineering teams first (with Python as the second ecosystem) dealing with painful dependency and framework upgrades.
- **v0.1 release proof** (`owner: 2026-12-08-renewal-engine-renewal-engine-first-release-p-00a521`): An executable end-to-end CLI running one bounded real migration (e.g., Express 4->5 or Pydantic v1->v2) against differential characterization fixtures and catching a deliberately broken transformation. *(Director initial pick for v0.1: Express 4 -> Express 5, with Pydantic v1 -> v2 tracked as the first Python spec quest.)*
- **Out of scope in year 1** (`owner: 2026-12-08-renewal-engine-renewal-engine-out-of-scope-4ca053`): Automatic merging or unreviewed production migrations, hosted SaaS uploading private code by default, universal day-1 language support, and database-schema or multi-repository migrations until single-repository migrations are proven.

## Architecture & stack

- **Runtime & language:** TypeScript on Node.js 22+ (`pnpm` package manager, Vitest for tests).
- **Execution model:** Local-first CLI (`renewal`). Repositories, fixtures, and optional credentials stay under the user's control; no source code is uploaded to any hosted service.
- **Core pipeline (v0.1):**
  1. **Characterization fixtures** capture representative inputs, outputs, side effects, and error paths with explicit, narrow normalizers for nondeterministic fields (timestamps, ephemeral ports, dynamic headers).
  2. **Affected-code mapping & recipes** apply narrow deterministic transforms, surface unsupported patterns for human review, and guarantee idempotence (or explicit already-migrated refusal) on re-run.
  3. **Differential execution & reporting** runs baseline and migrated candidates in isolated environments, classifies expected changes vs. regressions vs. unmeasured behavior, includes a deliberately broken transformation check to prove harness sensitivity, and outputs review + rollback guidance.

## Non-negotiable engineering invariants

Follow `.agents/skills/renewal-engine-validation/SKILL.md` for all implementation and validation PRs:

1. **Pin everything:** Pin reference fixture revisions, licenses, and baseline/target runtime versions.
2. **Test first:** Every feature or bug fix lands with a failing check/test reproduced before the fix and passing after.
3. **Fault sensitivity:** A differential harness that cannot catch a deliberately wrong transformation does not prove behavioral preservation.
4. **Idempotence & narrow diffs:** Recipes must not perform unrelated rewrites and must be safe/explicit on repeated application.
5. **No hidden nondeterminism:** Normalize nondeterministic values explicitly and narrowly; never silently ignore mismatches or mask secrets.
6. **Honest status & evidence:** Report real command output; never present unrun checks or plans as passing proof.

## Workflow & PR discipline

- **One task, one branch, one PR:** Keep PRs small (~600 changed lines or fewer) and vertically sliceable.
- **License:** GNU AGPL-3.0 (`LICENSE`). Do not alter license terms; verify compatibility before adding any dependency.
- **Security & privacy:** Never commit secrets, tokens, or private repository data. No paid APIs, purchases, or external publications without explicit owner approval.
- **Cross-family review (`review-bound`):** Every PR authored by an autonomous agent includes `Built-by: <executed-model-id>` in the PR body and requires `APPROVE` verdicts from two distinct non-author model families bound to the current head SHA, plus green CI.
- **State files:** Keep `PROGRESS.md` and `BLOCKERS.md` accurate in the repository. Track milestone work in GitHub issues and `tanduna/quests.json`.
