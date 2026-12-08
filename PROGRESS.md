# Renewal Engine — Progress

Last updated: 2026-12-08

## Current stage

Transitioning from founding planning repository (`f434e00`) to contributor-ready open-source project and v0.1 implementation (TypeScript/Node 22 local CLI; director's initial reference migration pick: Express 4 -> 5).

## Milestones

| Wave | Milestone | Status | Notes |
| --- | --- | --- | --- |
| Prep | Contributor readiness & governance (T1–T2) | In progress | PR #2 (governance + CI + `review-bound`) merged (`e91ea39`); T2 (ambitious Q1–Q4 roadmap, README, CONTRIBUTING, 10 Tanduna quests) in review (PR #11) |
| W1 | Know what must survive (T3–T4) | Next | Initial Express 4 -> 5 pinned fixture + characterization harness |
| W2 | Understand and propose a narrow change (T5) | Planned | Affected-code mapper + deterministic Express 4 -> 5 recipe |
| W3 | Compare behavior, including failures (T6) | Planned | Differential runner + fault-sensitivity check + review/rollback report (v0.1 proof) |
| W4 | Recipes other maintainers can trust (Q2) | Planned | Open Recipe Kit v1, Auto-Characterization, container isolation, Python ecosystem launch |
| W5 | Modernize connected systems carefully (Q4+) | Deferred (post single-repo) | Staged multi-repo ordering & data recovery (deferred per owner scope decision) |
| W6 | An ecosystem that stays maintainable (Q3–Q4) | Planned | 25+ continuously mutation-tested recipes, Adversarial Truth Score, >70% OSS pilot merge bar |

## Baseline & merged PRs

- `f434e00` (2026-12-08 baseline): Founding vision, roadmap, task contracts, AGPL-3.0 license (verified GitHub SPDX: `AGPL-3.0`), and validation skill.
- Master execution tracking issue: [#1](https://github.com/thepianistdirector/renewal-engine/issues/1)
- [#2](https://github.com/thepianistdirector/renewal-engine/pull/2) (`e91ea39`): Added `AGENTS.md`, `PROGRESS.md`, `BLOCKERS.md`, `.github/review-models.json`, merge-time `CI / verify`, and `review-bound` cross-family gate.
