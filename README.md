# Renewal Engine

**Would your permanent redirect still be permanent after upgrading Express?** A server can start, send users to the right page and quietly change a 301 to a 302.

Renewal Engine helps open-source maintainers and JavaScript or TypeScript teams review framework upgrades locally. **Today** you can inspect the Express 4 → 5 recipe and run eight requests against a bundled app. The tests also show why the unchanged app fails on Express 5. Automatic migration and verification of your own service are still planned.

[Try the example](#try-the-example) · [First contribution](#first-contribution) · [Roadmap](ROADMAP.md) · [Tanduna](https://tanduna.com/projects/renewal-engine)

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

## Try the draft upgrade

[PR #65](https://github.com/thepianistdirector/renewal-engine/pull/65) contains a [fixture-only rehearsal](https://github.com/thepianistdirector/renewal-engine/blob/7127ea61b4bd24a65026264e4112d41d6b62b700/docs/express-rehearsal.md). From the fresh checkout above, review that revision and use a separate worktree. The program accepts no project path.

```sh
(
set -e
git fetch --no-tags origin refs/pull/65/head
git worktree add --detach ../renewal-demo 7127ea61b4bd24a65026264e4112d41d6b62b700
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
