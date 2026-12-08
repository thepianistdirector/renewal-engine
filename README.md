# Renewal Engine

**Turn multi-month, high-anxiety framework upgrades into routine, evidence-backed pull requests you can trust in an afternoon.** Renewal Engine is an open-source (AGPL-3.0), local-first TypeScript/Node CLI, open migration recipe format, and adversarial differential execution harness that helps JS/TS and Python teams modernize aging libraries and frameworks without silently losing the behavior users rely on — keeping 100% of your code on your machine by default.

![Renewal Engine: aspirational concept, not an implemented product](assets/vision-concept.png)

> **Status (2026-12-08):** Foundation merged: the `renewal` TypeScript/Node 22 CLI scaffold, the recipe manifest contract (exact version pins enforced), and the pinned Express 4.21.2 -> 5.1.0 reference fixture ([#14](https://github.com/thepianistdirector/renewal-engine/pull/14)). The characterization harness, recipe transforms and differential runner (T4–T6 in [Issue #1](https://github.com/thepianistdirector/renewal-engine/issues/1)) are not merged yet; see [PROGRESS.md](PROGRESS.md) and the [12-month roadmap to v1.0](ROADMAP.md). The image above is a vision concept, not a screenshot (see [assets/README.md](assets/README.md)).

## Why Renewal Engine exists

Software does not stay stuck on Express 4, Pydantic v1, Zod v3, or ESLint 8 because rewriting syntax is hard. It stays stuck because **a green compiler and passing unit tests do not prove behavior survived**. Renewal Engine attacks the real bottleneck:

1. **Characterization nets:** Capture (and by Q2 auto-discover) real runtime contracts — HTTP statuses, headers, bodies, errors, and side effects — with explicit, narrow normalizers for nondeterministic fields.
2. **Narrow, idempotent recipes:** Apply deterministic AST/source transforms first, surface ambiguous semantic changes for human review, and guarantee zero-diff (or explicit refusal) on re-run.
3. **Adversarial differential verification:** Run old and new versions side-by-side in isolated environments and **inject deliberate migration faults ("Truth Score")** so the harness proves it catches subtle regressions before any human reviews the PR.
4. **Actionable decision dossiers:** Produce exact contract diffs, Markdown/SARIF review summaries, reproduction commands, and clear rollback guidance.

See the full [12-Month Roadmap (Q1 -> Q4)](ROADMAP.md) for how v0.1 ladders to 25+ continuously mutation-tested recipes across JS/TS and Python, auto-characterization, container isolation, and Zero-CVE Legacy Rescue.

## How to run

**Prerequisites:** Node.js 22+ and `pnpm` (or `corepack enable`).

Build, test and try the CLI:

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test                                # builds dist/ then runs Vitest
pnpm run cli -- list-recipes             # lists built-in recipes
pnpm run cli -- inspect express-4-to-5   # shows pins, preserved contracts and fault checks
node scripts/validate-quests.mjs         # validates tanduna/quests.json
```

The tests start the reference fixture on real Express 4.21.2 (all documented contracts pass) and show the unmigrated fixture failing on Express 5.1.0. Migrating it (`renewal apply`) and comparing behavior (`renewal verify`) are the next roadmap tasks.

## How to contribute

You can contribute directly via a **GitHub Pull Request** today, or via **[Tanduna](https://tanduna.com)** once the public project listing goes live at launch:

1. **Pick a scoped quest:** Browse [tanduna/quests.json](tanduna/quests.json) (10 well-scoped quests laddering directly into Q1–Q3 milestones) or open [GitHub `quest` issues](https://github.com/thepianistdirector/renewal-engine/issues?q=is%3Aissue+is%3Aopen+label%3Aquest). New here? Start with [`good first issue`](https://github.com/thepianistdirector/renewal-engine/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).
2. **Read the contract & validation invariants:** Check [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md), and the [validation skill](.agents/skills/renewal-engine-validation/SKILL.md).
3. **Build test-first in a focused branch/fork:** Stay inside the quest's `scope_paths`, reproduce a failing check/test before implementing, and run the quest's `test_command`.
4. **Open a PR (or submit via Tanduna):** Quote exact command outputs for every acceptance criterion and state any unrun checks honestly.

## Scope guardrails (Year 1)

- **Local-first & private by default:** Your code and credentials stay under your control; zero hosted SaaS uploads by default.
- **Human review required:** No automatic merging or unreviewed production migrations.
- **Depth before sprawl:** JS/TS first, Python second — prove deep behavioral reliability before opening a universal language free-for-all.
- **Single-repo mastery first:** Database-schema and multi-repository migrations stay deferred until single-repo upgrades are rock-solid.

## Existing foundations we learn from

- [OpenRewrite](https://docs.openrewrite.org/) — related automated refactoring ecosystem (reference only, not a partner or endorsement).

## License

Published under [GNU AGPL-3.0](LICENSE). See [CONTRIBUTING.md](CONTRIBUTING.md) for attribution and contribution guidelines.
