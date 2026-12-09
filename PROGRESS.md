# Renewal Engine — Progress

Last updated: 2026-12-08

## Current stage

Foundation merged (CLI scaffold, recipe manifest contract, pinned Express 4.21.2 -> 5.1.0 reference app). The next three months are planned as six waves of quests ([ROADMAP.md](ROADMAP.md), [tanduna/quests.json](tanduna/quests.json)), each a GitHub `quest` issue and a Tanduna task. v0.1 is planned for wave 5 (Feb 2–15, 2027). On 2026-12-09 the quarter was re-planned after a quality review: 23 substantial quests (RE-Q54–RE-Q76) replace 51 small ones, so no piece of work is counted twice. They are published on Tanduna as one plan (publication `tpub_d0bffb9bd8431d84a61eef973b0f9cf8`, poll `prp_36b8874143fb62dfc5b7b207e3ff2b68`, self-review passed, approved); the 51 replaced quests are closed there as superseded. With RE-Q02 and RE-Q44, 25 quests are open. The grouping and the replaced-quest map are in [tanduna/quarter-plan.json](tanduna/quarter-plan.json). Project images for Tanduna live in [docs/assets/tanduna/](docs/assets/tanduna/images.json).

## Waves

| Wave | Dates | Status | Quests |
| --- | --- | --- | --- |
| Start now | open | Open | RE-Q02 (Pydantic spec); published on Tanduna |
| 1. Record what the app does today | Dec 8 – Dec 21, 2026 | Next | RE-Q54, RE-Q55, RE-Q56 |
| 2. Catch the edge cases that break real apps | Dec 22 – Jan 4 | Planned | RE-Q57, RE-Q58, RE-Q59 |
| 3. Find every line that must change | Jan 5 – Jan 18 | Planned | RE-Q60, RE-Q61, RE-Q62 |
| 4. Apply the change safely | Jan 19 – Feb 1 | Planned | RE-Q63, RE-Q64 |
| 5. Prove behavior survived (v0.1) | Feb 2 – Feb 15 | Planned | RE-Q65–RE-Q69 |
| 6. Recipes anyone can write | Feb 16 – Mar 1 | Planned | RE-Q70–RE-Q76, RE-Q44 |

Earlier unreviewed drafts of the harness (`task/T4`, closed PR #15) and the recipe mapper (`task/T5-wip`) are parked; their work is now covered by quests RE-Q54–RE-Q56 (wave 1) and RE-Q60–RE-Q63 (waves 3 and 4).

## Baseline & merged PRs

- `f434e00` (2026-12-08 baseline): Founding vision, roadmap, task contracts, AGPL-3.0 license (verified GitHub SPDX: `AGPL-3.0`), and validation skill.
- Master execution tracking issue: [#1](https://github.com/thepianistdirector/renewal-engine/issues/1)
- [#2](https://github.com/thepianistdirector/renewal-engine/pull/2) (`e91ea39`): Added `AGENTS.md`, `PROGRESS.md`, `BLOCKERS.md`, `.github/review-models.json`, merge-time `CI / verify`, and `review-bound` cross-family gate.
- [#11](https://github.com/thepianistdirector/renewal-engine/pull/11) (`53da567`): Ambitious 12-month roadmap, README, CONTRIBUTING, and 10 Tanduna quests in `tanduna/quests.json` synced with GitHub issues #3–#10, #12–#13.
- [#14](https://github.com/thepianistdirector/renewal-engine/pull/14): TypeScript/Node 22 `renewal` CLI scaffold, recipe manifest validator with exact SemVer/PEP 440 pins, and pinned Express 4.21.2 -> 5.1.0 reference fixture with tests on real runtimes.
