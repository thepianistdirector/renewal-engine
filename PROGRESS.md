# Renewal Engine — Progress

Last updated: 2026-12-08

## Current stage

Foundation merged (CLI scaffold, recipe manifest contract, pinned Express 4.21.2 -> 5.1.0 reference app). The next three months are planned as six waves of quests ([ROADMAP.md](ROADMAP.md), [tanduna/quests.json](tanduna/quests.json)), each a GitHub `quest` issue and a Tanduna task. v0.1 is planned for wave 5 (Feb 3–16, 2027).

## Waves

| Wave | Dates | Status | Quests |
| --- | --- | --- | --- |
| Start now | open | Open | RE-Q02 (Pydantic spec), RE-Q03 (recipe JSON Schema); published on Tanduna |
| 1. Record what the app does today | Dec 9 – Dec 22, 2026 | Next | RE-Q11–RE-Q17 (#16–#22) |
| 2. Catch the edge cases that break real apps | Dec 23 – Jan 5 | Planned | RE-Q01, RE-Q18–RE-Q21, RE-Q10 |
| 3. Find every line that must change | Jan 6 – Jan 19 | Planned | RE-Q22–RE-Q28, RE-Q04, RE-Q05 |
| 4. Apply the change safely | Jan 20 – Feb 2 | Planned | RE-Q29–RE-Q32 |
| 5. Prove behavior survived (v0.1) | Feb 3 – Feb 16 | Planned | RE-Q33–RE-Q39, RE-Q06 |
| 6. Recipes anyone can write | Feb 17 – Mar 2 | Planned | RE-Q40–RE-Q44, RE-Q07, RE-Q08, RE-Q09 |

Earlier unreviewed drafts of the harness (`task/T4`, closed PR #15) and the recipe mapper (`task/T5-wip`) are parked; their work is now split into wave 1, 3 and 4 quests.

## Baseline & merged PRs

- `f434e00` (2026-12-08 baseline): Founding vision, roadmap, task contracts, AGPL-3.0 license (verified GitHub SPDX: `AGPL-3.0`), and validation skill.
- Master execution tracking issue: [#1](https://github.com/thepianistdirector/renewal-engine/issues/1)
- [#2](https://github.com/thepianistdirector/renewal-engine/pull/2) (`e91ea39`): Added `AGENTS.md`, `PROGRESS.md`, `BLOCKERS.md`, `.github/review-models.json`, merge-time `CI / verify`, and `review-bound` cross-family gate.
- [#11](https://github.com/thepianistdirector/renewal-engine/pull/11) (`53da567`): Ambitious 12-month roadmap, README, CONTRIBUTING, and 10 Tanduna quests in `tanduna/quests.json` synced with GitHub issues #3–#10, #12–#13.
- [#14](https://github.com/thepianistdirector/renewal-engine/pull/14): TypeScript/Node 22 `renewal` CLI scaffold, recipe manifest validator with exact SemVer/PEP 440 pins, and pinned Express 4.21.2 -> 5.1.0 reference fixture with tests on real runtimes.
