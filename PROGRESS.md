# Renewal Engine — Progress

Last updated: 2026-12-08

## Current stage

Transitioning from founding planning repository (`f434e00`) to contributor-ready open-source project and v0.1 implementation (TypeScript/Node 22 local CLI; director's initial reference migration pick: Express 4 -> 5).

## Milestones

| Wave | Milestone | Status | Notes |
| --- | --- | --- | --- |
| Prep | Contributor readiness & governance (T1–T2) | Done | PR #2 (governance + CI + `review-bound`, `e91ea39`) and PR #11 (Q1–Q4 roadmap, README, CONTRIBUTING, 10 Tanduna quests, `53da567`) merged |
| W1 | Know what must survive (T3–T4) | In progress | T3 (CLI scaffold, manifest contract, pinned Express 4 -> 5 fixture) in PR #14; T4 harness parked on `task/T4` (closed PR #15, unreviewed) |
| W2 | Understand and propose a narrow change (T5) | Planned | Affected-code mapper + deterministic Express 4 -> 5 recipe (unreviewed draft parked on `task/T5-wip`) |
| W3 | Compare behavior, including failures (T6) | Planned | Differential runner + fault-sensitivity check + review/rollback report (v0.1 proof) |
| W4 | Recipes other maintainers can trust (Q2) | Planned | Open Recipe Kit v1, Auto-Characterization, container isolation, Python ecosystem launch |
| W5 | Modernize connected systems carefully (Q4+) | Deferred (post single-repo) | Staged multi-repo ordering & data recovery (deferred per owner scope decision) |
| W6 | An ecosystem that stays maintainable (Q3–Q4) | Planned | 25+ continuously mutation-tested recipes, Adversarial Truth Score, >70% OSS pilot merge bar |

## Baseline & merged PRs

- `f434e00` (2026-12-08 baseline): Founding vision, roadmap, task contracts, AGPL-3.0 license (verified GitHub SPDX: `AGPL-3.0`), and validation skill.
- Master execution tracking issue: [#1](https://github.com/thepianistdirector/renewal-engine/issues/1)
- [#2](https://github.com/thepianistdirector/renewal-engine/pull/2) (`e91ea39`): Added `AGENTS.md`, `PROGRESS.md`, `BLOCKERS.md`, `.github/review-models.json`, merge-time `CI / verify`, and `review-bound` cross-family gate.
- [#11](https://github.com/thepianistdirector/renewal-engine/pull/11) (`53da567`): Ambitious 12-month roadmap, README, CONTRIBUTING, and 10 Tanduna quests in `tanduna/quests.json` synced with GitHub issues #3–#10, #12–#13.
- [#14](https://github.com/thepianistdirector/renewal-engine/pull/14): TypeScript/Node 22 `renewal` CLI scaffold, recipe manifest validator with exact SemVer/PEP 440 pins, and pinned Express 4.21.2 -> 5.1.0 reference fixture with tests on real runtimes.
