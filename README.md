# Renewal Engine

**Turn multi-month, high-anxiety framework upgrades into routine, evidence-backed pull requests you can trust in an afternoon.** Renewal Engine is an open-source (AGPL-3.0), local-first TypeScript/Node CLI, open migration recipe format, and adversarial differential execution harness that helps JS/TS and Python teams modernize aging libraries and frameworks without silently losing the behavior users rely on — keeping 100% of your code on your machine.

![Renewal Engine: aspirational concept, not an implemented product](assets/vision-concept.png)

> **Status (2026-12-08):** Active build toward **v0.1** (Q1 of our [12-month roadmap to v1.0](ROADMAP.md)). Governance, ambitious Q1–Q4 roadmap, validation invariants, and 10 scoped contributor quests are live; the v0.1 CLI and initial Express 4 -> Express 5 reference migration are currently under active development (tracked in [Issue #1](https://github.com/thepianistdirector/renewal-engine/issues/1) and [PROGRESS.md](PROGRESS.md)). The image above is a vision concept, not a screenshot (see [assets/README.md](assets/README.md)).

## Why Renewal Engine exists

Software does not stay stuck on Express 4, Pydantic v1, Zod v3, or ESLint 8 because rewriting syntax is hard. It stays stuck because **a green compiler and passing unit tests do not prove behavior survived**. Renewal Engine attacks the real bottleneck:

1. **Characterization nets:** Capture (and by Q2 auto-discover) real runtime contracts — HTTP statuses, headers, bodies, errors, and side effects — with explicit, narrow normalizers for nondeterministic fields.
2. **Narrow, idempotent recipes:** Apply deterministic AST/source transforms first, surface ambiguous semantic changes for human review, and guarantee zero-diff (or explicit refusal) on re-run.
3. **Adversarial differential verification:** Run old and new versions side-by-side in isolated environments and **inject deliberate migration faults ("Truth Score")** so the harness proves it catches subtle regressions before any human reviews the PR.
4. **Actionable decision dossiers:** Produce exact contract diffs, Markdown/SARIF review summaries, reproduction commands, and clear rollback guidance.

See the full [12-Month Roadmap (Q1 -> Q4)](ROADMAP.md) for how v0.1 ladders to 25+ continuously mutation-tested recipes across JS/TS and Python, auto-characterization, container isolation, and Zero-CVE Legacy Rescue.

## How to run

**Prerequisites:** Node.js 22+ and `pnpm` (or `corepack enable`).

Validate repository quests and metadata today:

```sh
node scripts/validate-quests.mjs
```

Once the v0.1 TypeScript scaffold lands (Issue #1, T3–T6), local build and verification run with:

```sh
pnpm install
pnpm run typecheck
pnpm test
```

## How to contribute

You can contribute either through **[Tanduna](https://tanduna.com/projects/renewal-engine)** or directly via a **GitHub Pull Request**:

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
