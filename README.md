# Renewal Engine

![Two machines, one lit amber and one teal, take the same inputs and produce matching outputs](docs/assets/cover.png)

**Upgrade the libraries your software depends on without quietly breaking what your users rely on.**

When a big library ships a new major version, many teams stay on the old one for years. Changing the code is not the hard part. The hard part is knowing that nothing your users depend on changed: a redirect that now returns a different code, a cookie that is no longer cleared, an error that is now swallowed. Renewal Engine records how your app behaves today, makes only the narrow code changes the new version needs, runs the old and new app side by side on the same requests, and shows you every difference before you merge. It plants a small deliberate mistake to prove the check would notice one. Everything runs on your own machine; your code is never uploaded. It is free and open source under the [GNU AGPL-3.0](LICENSE).

## Who it is for

Maintainers of open-source projects and teams who build web services in JavaScript or TypeScript and are stuck on an old major version because the upgrade feels risky. Python teams come next, starting with Pydantic. You need to be comfortable running a command in a terminal; you do not need to know how the tool works inside.

## How it works

![Four stations: recording, a narrow change, a side-by-side comparison and a report with one flagged row](docs/assets/pipeline.png)

1. **Record.** Send a set of requests to your current app and save what it answers, cleaning only the values that change on every run (dates, ports, session tokens).
2. **Change.** Apply a recipe: small, exact rewrites for the new version. Anything the recipe is unsure about is listed for a person to review instead of guessed.
3. **Compare.** Run the old and new app side by side on the same requests. Every difference is sorted into "changed on purpose", "regression" or "not measured". A planted mistake proves the comparison would catch a real one.
4. **Report.** Get a review and rollback report you can attach to the pull request.

## What works today

Not much yet for your own app, and we say so plainly. Today you can build the command-line tool from source, list the built-in recipe for Express 4 to 5, and print what it promises to keep the same. Recipe files are checked strictly: a recipe that names a loose version range is refused. A small example Express app ships with tests that run it on real Express 4 (everything works) and on Express 5 without changes (it breaks), which is the gap the tool will close.

## What does not exist yet

Recording your app's behavior, rewriting your code, the side-by-side comparison and the report are all still being built. The first release you can point at a real Express app (v0.1) is planned for mid-February 2027. Other libraries, Python, and running the comparison inside containers come after that. See [PROGRESS.md](PROGRESS.md) for what has landed.

## Try it

You need Node.js 22 or later and `pnpm`. On Node.js 22–24, `corepack enable` provides `pnpm`; Node.js 25 and later no longer bundle Corepack, so install it first with `npm install -g corepack`.

```sh
corepack enable                          # Node.js 25+: npm install -g corepack first
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test                                # builds dist/ then runs Vitest
pnpm run cli -- list-recipes             # lists built-in recipes
pnpm run cli -- inspect express-4-to-5   # shows pins and counts of preserved behaviors and planted-mistake checks
pnpm run cli -- inspect express-4-to-5 --json   # prints the full recipe, including each preserved behavior
node scripts/validate-quests.mjs         # validates tanduna/quests.json
```

## Roadmap

The full plan, including the 3-year and 5-year view, is in [ROADMAP.md](ROADMAP.md).

**Next 3 months**, in waves of about two weeks:

| Wave | Dates | True once it is done |
|---|---|---|
| Start now | open | Two specs that need nothing else first: the Pydantic v1 to v2 migration and a formal schema for recipe files. |
| 1. Record what the app does today | Dec 8 – Dec 21 | Anyone can record how the Express 4 example app behaves as a replayable file and check a live app against it. |
| 2. Catch the edge cases that break real apps | Dec 22 – Jan 4 | Recordings cover query parsing, cookies, async errors, redirects, optional route parameters and form bodies; flaky recordings are detected, and a starter recording can be drafted from an app's routes. |
| 3. Find every line that must change | Jan 5 – Jan 18 | `renewal plan` lists every Express 4 call that must change and every risky pattern a person must review, without touching any file. |
| 4. Apply the change safely | Jan 19 – Feb 1 | `renewal apply` rewrites an Express 4 app narrowly and repeatably, covers the remaining Express 5 breaking changes, and the migrated example app boots on Express 5. |
| 5. Prove behavior survived (v0.1) | Feb 2 – Feb 15 | `renewal verify` runs old and new side by side, flags every changed behavior, proves it catches a planted mistake, and writes a review and rollback report. |
| 6. Recipes anyone can write | Feb 16 – Mar 1 | An outside contributor can write and check a new recipe with a guide and one command, the Zod 3 to 4 recipe exists, every report carries a Truth Score, and the first pilot projects are lined up. |

**Next 12 months:** v0.1 for Express in February; Zod, ESLint, containers and the first Python recipe (Pydantic) by May; 15 recipes, a planted-mistake score on every report and 25 volunteer open-source pilots by August; v1.0 with more than 25 continuously tested recipes, `renewal audit` and chained upgrades by November.

**In 3 years:** library authors ship a tested recipe with each major release, and the catalog covers more than 200 migrations. **In 5 years:** falling behind on dependencies stops being normal, for small nonprofits as much as for large companies.

## How you can help

Pick a task from the [GitHub `quest` issues](https://github.com/thepianistdirector/renewal-engine/issues?q=is%3Aissue+is%3Aopen+label%3Aquest) or from the project on [Tanduna](https://tanduna.com). Each one says why it matters, which files you may touch, the commands to run and how it will be checked; [`good first issue`](https://github.com/thepianistdirector/renewal-engine/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) marks the easiest. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md), write the failing test first, keep the change small, and paste the real command output into your pull request. Maintainers review every change before it merges. If you know Pydantic, Zod or ESLint well, the migration specs are a good way in.

## Ground rules for year one

- Nothing merges automatically; a person reviews every migration.
- Your code stays on your machine. No hosted service receives it by default.
- JavaScript and TypeScript first, Python second.
- Upgrades across several repositories and database-schema changes wait until single-repository upgrades are proven.

## Related work

- [OpenRewrite](https://docs.openrewrite.org/): automated refactoring for the JVM ecosystem (reference only, not a partner or endorsement).

## License

[GNU AGPL-3.0](LICENSE). Image credits and prompts: [docs/assets/IMAGES.md](docs/assets/IMAGES.md).
