# Renewal Engine

Renewal Engine is an open-source, local-first TypeScript/Node CLI and open migration recipe system that helps maintainers upgrade aging libraries and frameworks without silently losing behavior people rely on — pairing narrow deterministic transforms with differential characterization runs that catch subtle regressions a green build would miss.

![Renewal Engine: aspirational concept, not an implemented product](assets/vision-concept.png)

> **Status (2026-12-08):** Active early build toward **v0.1**. Governance, roadmap, validation invariants, and contributor quests are live; the v0.1 CLI and initial Express 4 -> Express 5 reference migration are currently under active development (tracked in [Issue #1](https://github.com/thepianistdirector/renewal-engine/issues/1) and [PROGRESS.md](PROGRESS.md)). The image above is a vision concept, not a screenshot (see [assets/README.md](assets/README.md)).

## What v0.1 is proving

1. **Pin a real migration:** Express 4 -> Express 5 on a self-contained reference fixture with explicit preserved contracts and non-goals.
2. **Capture characterization fixtures:** Deterministic HTTP inputs, outputs, headers, and error paths with narrow, explicit nondeterministic normalizers.
3. **Transform narrowly & idempotently:** Apply deterministic migration rules, flag unsupported patterns for human review, and guarantee zero-diff (or explicit refusal) on re-run.
4. **Prove differential sensitivity:** Execute baseline and transformed candidate in isolated processes, report expected changes vs. regressions vs. unmeasured behavior, and **catch a deliberately broken transformation** alongside clear rollback guidance.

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

1. **Pick a scoped quest:** Browse [tanduna/quests.json](tanduna/quests.json) or open [GitHub `quest` issues](https://github.com/thepianistdirector/renewal-engine/issues?q=is%3Aissue+is%3Aopen+label%3Aquest) (look for [`good first issue`](https://github.com/thepianistdirector/renewal-engine/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) to get started quickly).
2. **Read the project contract & invariants:** Check [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md), and the [validation skill](.agents/skills/renewal-engine-validation/SKILL.md).
3. **Build test-first in a focused branch/fork:** Keep changes strictly inside the quest's `scope_paths`, add a failing test before your fix/feature, and run the quest's `test_command`.
4. **Open a PR (or submit via Tanduna):** Include exact command outputs for every acceptance criterion and list any unrun checks honestly.

## Scope boundaries (Year 1)

- **Local-first by default:** Repositories and credentials stay on your machine; no automatic upload of private code to a hosted service.
- **Human review required:** No automatic merging or unreviewed production migrations.
- **Focused ecosystems first:** JS/TS first, Python second — not universal day-1 language support.
- **Single-repo before multi-repo/DB:** Database schema and multi-repository migrations stay deferred until single-repo migrations are solid.

## Existing foundations we learn from

- [OpenRewrite](https://docs.openrewrite.org/) — related automated refactoring ecosystem (reference only, not a partner or endorsement).

## License

Published under [GNU AGPL-3.0](LICENSE). See [CONTRIBUTING.md](CONTRIBUTING.md) for attribution and contribution guidelines.
