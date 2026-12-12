# Renewal Engine

**Can you switch the old system off?** A replacement can pass every check because it still calls the service you want to retire. In our fictional shop the monthly total even balances when two trade payouts land on the wrong dates.

Renewal Engine helps open-source maintainers and JavaScript or TypeScript teams review a framework upgrade locally. The aim is a small pull request you can review in an afternoon, with evidence of what changed and how to recover one failed step without losing earlier upgrades. The [2036 goal](ROADMAP.md) is to retire a decades-old estate across repositories, databases, hardware and languages with evidence at each cutoff.

- **On main** at `74b68fc7` you can [inspect an Express recipe](#try-the-example) and test eight baseline requests.
- **In review** you can [try the shop](#rehearse-the-shop-cutoff) or [rehearse an Express upgrade](#try-the-draft-upgrade). Both use disposable fixtures. Neither operates on your production systems.
- **Contribute** by [documenting a behavior](#first-contribution) that a replacement must preserve. Check [live quests](https://tanduna.com/projects/renewal-engine/quests) first.

## Try the example

Use Node.js 22+ and pnpm in a fresh checkout. The repository declares its package manager version in [package.json](package.json). Installation needs registry access. The fixture uses loopback only.

```sh
git clone https://github.com/thepianistdirector/renewal-engine.git
cd renewal-engine
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
node dist/cli.js list-recipes
node dist/cli.js inspect express-4-to-5 --json
```

Expect green tests, including one that **expects startup to fail** on Express 5 because it removed `app.del`. Express 4 deprecation warnings are expected. The JSON lists five proposed rules and one fault check. Inspecting a recipe does not run those rules.

## Rehearse the shop cutoff

Use the fresh clone above, with Git and a trusted local `python3`. This [unmerged shop draft](https://github.com/thepianistdirector/renewal-engine/pull/73) is pinned so you can inspect the [code and scenario](https://github.com/thepianistdirector/renewal-engine/blob/92f833f3fea5b71399fea7e395d0236f99a908fe/docs/shop.md) before running it. Both draft examples fetch the GitHub PR ref and select the reviewed commit. If that commit is unavailable, stop and check the PR for a revised guide. After integration use the corresponding guide on main.

```sh
(
set -e
git fetch --no-tags origin refs/pull/73/head
git worktree add --detach ../renewal-shop 92f833f3fea5b71399fea7e395d0236f99a908fe
cd ../renewal-shop
pnpm install --frozen-lockfile
pnpm run build
node dist/shop.js map
node dist/shop.js rehearse weekday
node dist/shop.js report review.html
)
```

Open `../renewal-shop/review.html`. Compare the wrong rule, interrupted journal conversion and correction. In the shop worktree try `node dist/shop.js advise winter` separately. Expect exit 1. The local model fits January and February but misplaces the March reserve. `node dist/shop.js rehearse calendar` stops step two and keeps the first upgrade. Its rule is wrong even with the book connected. `node dist/shop.js rehearse interrupt` exits 2 after restoring the checkpoint.

[Review two cases offline](https://github.com/thepianistdirector/renewal-engine/blob/92f833f3fea5b71399fea7e395d0236f99a908fe/docs/shop.md#pass-two-counterexamples-to-another-reviewer) or [use the same operations from a client](https://github.com/thepianistdirector/renewal-engine/blob/92f833f3fea5b71399fea7e395d0236f99a908fe/docs/shop-clients.md). No model account is required. The shop uses a standard-library Python batch. The Pydantic migration remains a separate goal.

## Try the draft upgrade

[PR #65](https://github.com/thepianistdirector/renewal-engine/pull/65) contains a [fixture-only rehearsal](https://github.com/thepianistdirector/renewal-engine/blob/634bff01569bf5c939d6af498ef9005161cfa790/docs/express-rehearsal.md). From the fresh checkout above, review that revision and use a separate worktree. The program accepts no project path.

```sh
(
set -e
git fetch --no-tags origin refs/pull/65/head
git worktree add --detach ../renewal-demo 634bff01569bf5c939d6af498ef9005161cfa790
cd ../renewal-demo
pnpm install --frozen-lockfile
pnpm run build
node dist/demo.js
)
```

Read the line changes and look for 8/8 on both versions, 7/8 on the deliberately broken copy and 8/8 after rollback. In the demo worktree run `node dist/demo.js --broken` separately to make the candidate itself fail with exit 1. With `--omit-redirect`, seven passing checks miss the fault and the driver exits 2. These results concern only the pinned app.

## Read one change like a reviewer

| Version | Handler | What to check on GET /legacy-redirect |
| --- | --- | --- |
| Express 4.21.2 baseline | `res.redirect('/v2/items', 301)` | 301 and Location /v2/items |
| Express 5.1.0 proposal | `res.redirect(301, '/v2/items')` | Same status and destination |
| Deliberate mistake | `res.redirect(302, '/v2/items')` | Reject the temporary redirect even though the destination matches |

A client that follows redirects can hide this difference. Inspect the first response. The [worked example](docs/reference-migration-express-4-to-5.md) explains the remaining edits, recovery and blind spots. These are acceptance targets for the migration. The baseline tests alone cannot establish equivalence.

## First contribution

Start with [RE-Q02 on Tanduna](https://tanduna.com/projects/renewal-engine/quests/tsk_692d7ef9a1643125bcab08c4cae7f3d7). Pair a Pydantic v1 `.dict()` example with v2 `.model_dump()` and identify a field name that must survive. Read the complete spec before claiming. For TypeScript, [RE-Q54](https://tanduna.com/projects/renewal-engine/quests/tsk_6ce6f0202f2823ed140a3a4417e3e778) starts with a recording that repeats a case ID.

Check live availability and the [contribution guide](CONTRIBUTING.md). [Progress](PROGRESS.md) distinguishes merged features from plans. Every upgrade needs human review. No private source upload by default.

[GNU AGPL-3.0](LICENSE) · [Project rules](AGENTS.md)
