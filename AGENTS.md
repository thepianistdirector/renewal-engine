# Renewal Engine — Agent & Maintainer Operating Contract

Renewal Engine is an open-source (AGPL-3.0) modernization engine that helps software ecosystems upgrade dependencies and frameworks without silently losing behavior people rely on.

## Recorded owner decisions (`scope: project:renewal-engine`)

All strategic boundaries below were confirmed by Lucas on 2026-12-08:

- **12-month north star & ambition directive** (`owner: 2026-12-08-renewal-engine-renewal-engine-north-star-927472`, `2026-12-08-renewal-engine-renewal-engine-ambition-direct-e42e59`): Turn multi-month framework upgrades into evidence-backed afternoon PRs via a local TypeScript/Node CLI, open recipe format, auto-characterization, and adversarial differential execution ("Truth Score"), scaling aggressively across Q1–Q4 to v1.0 GA and 25+ continuously mutation-tested open-source migrations (beyond our 5+ minimum floor) across JS/TS and Python, with >70% merge acceptance on real OSS maintainer pilots.
- **First users & contributors** (`owner: 2026-12-08-renewal-engine-renewal-engine-first-users-19d64f`): Open-source maintainers and JS/TS engineering teams first, expanding to Python as our second ecosystem.
- **v0.1 release proof** (`owner: 2026-12-08-renewal-engine-renewal-engine-first-release-p-00a521`): An executable end-to-end CLI running one bounded real migration (e.g., Express 4->5 or Pydantic v1->v2) against differential characterization fixtures and catching a deliberately broken transformation. *(Director initial pick for v0.1: Express 4 -> Express 5, with Pydantic v1 -> v2 tracked as the first Python spec quest `RE-Q02`.)*
- **Out of scope in year 1** (`owner: 2026-12-08-renewal-engine-renewal-engine-out-of-scope-4ca053`): Automatic merging or unreviewed production migrations, hosted SaaS uploading private code by default, universal day-1 language support, and database-schema or multi-repository migrations until single-repository migrations are proven.
- **Public repo CI runners** (`owner: 2026-12-08-global-oss-public-repos-github-free-r-d5c787`): GitHub Actions workflows run on GitHub's free hosted `ubuntu-latest` runners (triggered at merge time via `ready-to-merge` label or `workflow_dispatch`), never on local developer machines for heavy builds/tests.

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

## Review evidence for this policy revision

Use one standalone `Built-by: <executed-model-id>` line. No other line may begin with the word `Built-by`, even in prose, with indentation or with different capitalization. The archived v1 path reserves one additional spelling for the effort line as documented in the review protocol. The same prefix rule applies to `Build-effort` for Astra authors. The current OpenAI ID is `gpt-6.3-astra`. An Astra author also needs one `Build-effort: high` or `Build-effort: xhigh` line backed by the actual run. Do not relabel a different or unknown model. Historical PRs supply no evidence that a producer emits this new author line. Verify producer support before relying on it.

For an Astra reviewer the v1 verdict uses the JSON field `effort` with value `high` or `xhigh`. The reader also understands the draft field `reviewer_effort`. If both are present, they must agree. Missing or weaker evidence cannot qualify. Two distinct non-author families must independently approve the same head. For an OpenAI author those families are represented by Opus 5.5 and Gemini 4 Neon.

Before spending any review budget or requesting an audit, run `node scripts/review-preflight.cjs <PR> <author@effort> <first-reviewer@effort> <second-reviewer@effort>` from a trusted checkout. For an outstanding final confirmation only, append `--confirm <reviewer-model-id>`. Stop on any failure. Require a deployed consumer, exact supported models and acknowledgement of the owner receipt for this revision. Never substitute identities or repeat a review to repair a missing receipt.

The [review protocol](docs/review-bound.md) uses the default branch for code and model policy. An inconsistent target or PR declaration can block review. The three-round correction route preserves historical verdicts and requires independent confirmations on the corrected revision. Ordinary CI remains separate.

Run `node --test scripts/test-review-policy.mjs` for synthetic events. The regular test suite runs the same checks. They issue no verdicts on GitHub.
