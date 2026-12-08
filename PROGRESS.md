# Renewal Engine — Progress

Last updated: 2026-12-08

## Current stage

Foundation merged (CLI scaffold, recipe manifest contract, pinned Express 4.21.2 -> 5.1.0 reference app). The next three months are planned as six waves of quests ([ROADMAP.md](ROADMAP.md), [tanduna/quests.json](tanduna/quests.json)), each a GitHub `quest` issue and a Tanduna task. v0.1 is planned for wave 5 (Feb 2–15, 2027). The quarter's 51 new quests are published on Tanduna as one plan with these six waves (poll `prp_1e37adf24f3598a3f5aec16a1dbabded`, review passed, approved 2026-12-08); the target six-wave grouping, including the already-published RE-Q02 and RE-Q03, is in [tanduna/quarter-plan.json](tanduna/quarter-plan.json). Project images for Tanduna live in [docs/assets/tanduna/](docs/assets/tanduna/images.json).

## Waves

| Wave | Dates | Status | Quests |
| --- | --- | --- | --- |
| Start now | open | Open | RE-Q02 (Pydantic spec), RE-Q03 (recipe JSON Schema); published on Tanduna |
| 1. Record what the app does today | Dec 8 – Dec 21, 2026 | Next | RE-Q11–RE-Q17, RE-Q45 |
| 2. Catch the edge cases that break real apps | Dec 22 – Jan 4 | Planned | RE-Q01, RE-Q18–RE-Q21, RE-Q10, RE-Q46–RE-Q48 |
| 3. Find every line that must change | Jan 5 – Jan 18 | Planned | RE-Q22–RE-Q28, RE-Q04, RE-Q05 |
| 4. Apply the change safely | Jan 19 – Feb 1 | Planned | RE-Q29–RE-Q32, RE-Q49–RE-Q52 |
| 5. Prove behavior survived (v0.1) | Feb 2 – Feb 15 | Planned | RE-Q33–RE-Q39, RE-Q06 |
| 6. Recipes anyone can write | Feb 16 – Mar 1 | Planned | RE-Q40–RE-Q44, RE-Q07, RE-Q08, RE-Q09, RE-Q53 |

Earlier unreviewed drafts of the harness (`task/T4`, closed PR #15) and the recipe mapper (`task/T5-wip`) are parked; their work is now split into wave 1, 3 and 4 quests.

## Baseline & merged PRs

- `f434e00` (2026-12-08 baseline): Founding vision, roadmap, task contracts, AGPL-3.0 license (verified GitHub SPDX: `AGPL-3.0`), and validation skill.
- Master execution tracking issue: [#1](https://github.com/thepianistdirector/renewal-engine/issues/1)
- [#2](https://github.com/thepianistdirector/renewal-engine/pull/2) (`e91ea39`): Added `AGENTS.md`, `PROGRESS.md`, `BLOCKERS.md`, `.github/review-models.json`, merge-time `CI / verify`, and `review-bound` cross-family gate.
- [#11](https://github.com/thepianistdirector/renewal-engine/pull/11) (`53da567`): Ambitious 12-month roadmap, README, CONTRIBUTING, and 10 Tanduna quests in `tanduna/quests.json` synced with GitHub issues #3–#10, #12–#13.
- [#14](https://github.com/thepianistdirector/renewal-engine/pull/14): TypeScript/Node 22 `renewal` CLI scaffold, recipe manifest validator with exact SemVer/PEP 440 pins, and pinned Express 4.21.2 -> 5.1.0 reference fixture with tests on real runtimes.
