# Renewal Engine — Progress

Checked 2026-12-12 UTC against main at `74b68fc7`.

## What a clean checkout proves

PR #14 merged. The CLI lists and inspects the pinned manifest. The tests exercise eight Express 4 requests and reject startup of the unchanged fixture on Express 5. There is no general migration command on this baseline.

[The live project](https://tanduna.com/projects/renewal-engine) showed 25 open quests across eight active wave entries. RE-Q54 and RE-Q60 now have claims for ongoing coordination on drafts #63 and #66. Both drafts predate their claims. RE-Q02, RE-Q44, RE-Q54 and RE-Q60 had no prerequisites. Recheck availability before starting.

[PR #50](https://github.com/thepianistdirector/renewal-engine/pull/50) introduced the presentation and assets. [PR #60](https://github.com/thepianistdirector/renewal-engine/pull/60) builds on it. Its latest files supersede the older counts in both descriptions. The [quarter map](tanduna/quarter-plan.json) tracks 23 replacements plus two retained specifications. See the [demo schedule](ROADMAP.md) and [image credits](docs/assets/IMAGES.md). Founding task contracts describe earlier planning.

Earlier unreviewed drafts of the harness (`task/T4`, closed PR #15) and the recipe mapper (`task/T5-wip`) are parked; their work is now covered by quests RE-Q54–RE-Q56 (wave 1) and RE-Q60–RE-Q63 (waves 3 and 4).

## Drafts for review

- [#63](https://github.com/thepianistdirector/renewal-engine/pull/63) validates recordings. [#64](https://github.com/thepianistdirector/renewal-engine/pull/64) builds on it to replay them on loopback. Compare with RE-Q54 and RE-Q55.
- [#65](https://github.com/thepianistdirector/renewal-engine/pull/65) builds on #64. The [rehearsal](README.md#try-the-draft-upgrade) uses fixed source substitutions and eight HTTP probes. It leaves general rules, edge cases and reporting open.
- [#66](https://github.com/thepianistdirector/renewal-engine/pull/66) independently maps call expressions and checks edit ranges for RE-Q60.

The fictional shop is a separate sequence based on main. Review [cutoff](https://github.com/thepianistdirector/renewal-engine/pull/67), [local suggestion](https://github.com/thepianistdirector/renewal-engine/pull/68), [checkpoint recovery](https://github.com/thepianistdirector/renewal-engine/pull/69), [portable handoff](https://github.com/thepianistdirector/renewal-engine/pull/70), [shared operations](https://github.com/thepianistdirector/renewal-engine/pull/71), [compatibility](https://github.com/thepianistdirector/renewal-engine/pull/72) and the [offline report](https://github.com/thepianistdirector/renewal-engine/pull/73) in order. The last draft includes the earlier six. See the [pinned walkthrough](README.md#rehearse-the-shop-cutoff).

Drafts alone establish no completion, release or maintainer adoption. Recheck each head and base after the preceding work merges.

## Baseline & merged PRs

- `f434e00` (2026-12-08 baseline): Founding vision, roadmap, task contracts, AGPL-3.0 license (verified GitHub SPDX: `AGPL-3.0`), and validation skill.
- Master execution tracking issue: [#1](https://github.com/thepianistdirector/renewal-engine/issues/1)
- [#2](https://github.com/thepianistdirector/renewal-engine/pull/2) (`e91ea39`): Added `AGENTS.md`, `PROGRESS.md`, `BLOCKERS.md`, `.github/review-models.json`, merge-time `CI / verify`, and `review-bound` cross-family gate.
- [#11](https://github.com/thepianistdirector/renewal-engine/pull/11) (`53da567`): Ambitious 12-month roadmap, README, CONTRIBUTING, and 10 Tanduna quests in `tanduna/quests.json` synced with GitHub issues #3–#10, #12–#13.
- [#14](https://github.com/thepianistdirector/renewal-engine/pull/14): TypeScript/Node 22 `renewal` CLI scaffold, recipe manifest validator with exact SemVer/PEP 440 pins, and pinned Express 4.21.2 -> 5.1.0 reference fixture with tests on real runtimes.
