# Renewal Engine — Progress

Checked 2026-12-11 against main at `74b68fc7`.

## What a clean checkout proves

PR #14 merged. The CLI lists and inspects the pinned manifest. The tests exercise eight Express 4 requests and reject startup of the unchanged fixture on Express 5. There is no general migration command on this baseline.

[The live project](https://tanduna.com/projects/renewal-engine) showed 25 open quests, none claimed or complete, across eight active waves. RE-Q02, RE-Q44, RE-Q54 and RE-Q60 had no prerequisites. Recheck availability before starting.

[PR #50](https://github.com/thepianistdirector/renewal-engine/pull/50) introduced the presentation and assets. [PR #60](https://github.com/thepianistdirector/renewal-engine/pull/60) builds on it. Its latest files supersede the older counts in both descriptions. The [quarter map](tanduna/quarter-plan.json) tracks 23 replacements plus two retained specifications. See the [demo schedule](ROADMAP.md) and [image credits](docs/assets/IMAGES.md). Founding task contracts describe earlier planning.

Earlier unreviewed drafts of the harness (`task/T4`, closed PR #15) and the recipe mapper (`task/T5-wip`) are parked; their work is now covered by quests RE-Q54–RE-Q56 (wave 1) and RE-Q60–RE-Q63 (waves 3 and 4).

## Baseline & merged PRs

- `f434e00` (2026-12-08 baseline): Founding vision, roadmap, task contracts, AGPL-3.0 license (verified GitHub SPDX: `AGPL-3.0`), and validation skill.
- Master execution tracking issue: [#1](https://github.com/thepianistdirector/renewal-engine/issues/1)
- [#2](https://github.com/thepianistdirector/renewal-engine/pull/2) (`e91ea39`): Added `AGENTS.md`, `PROGRESS.md`, `BLOCKERS.md`, `.github/review-models.json`, merge-time `CI / verify`, and `review-bound` cross-family gate.
- [#11](https://github.com/thepianistdirector/renewal-engine/pull/11) (`53da567`): Ambitious 12-month roadmap, README, CONTRIBUTING, and 10 Tanduna quests in `tanduna/quests.json` synced with GitHub issues #3–#10, #12–#13.
- [#14](https://github.com/thepianistdirector/renewal-engine/pull/14): TypeScript/Node 22 `renewal` CLI scaffold, recipe manifest validator with exact SemVer/PEP 440 pins, and pinned Express 4.21.2 -> 5.1.0 reference fixture with tests on real runtimes.
