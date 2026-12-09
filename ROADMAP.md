# Renewal Engine Roadmap

![Two machines, one lit amber and one teal, take the same inputs and produce matching outputs](docs/assets/cover.png)

**What changes for people who use it:** upgrading a library your software depends on stops being a risky, months-long project and becomes a pull request you can review in an afternoon, with proof that what your users rely on still works.

Teams stay on old major versions (Express 4, Pydantic v1, Zod 3, ESLint 8) for years. Rewriting the code is not the hard part; tools and coding assistants do that in minutes. The hard part is trusting the result, because "it compiles and the tests pass" does not catch a redirect that now returns a different code, a cookie that is no longer cleared, or an error that is now swallowed. Renewal Engine records how your app behaves today, makes only the narrow changes the new version needs, runs the old and new app side by side on the same requests, and shows you every difference before you merge. It plants a small deliberate mistake to prove the check is paying attention. Everything runs on your machine.

This page is the plan. [PROGRESS.md](PROGRESS.md) tracks what has actually landed.

## Next 3 months (December 2026 – February 2027)

Work is split into six waves of two weeks. Each wave has a name and one sentence that is true once it is done. Every task in a wave is a [GitHub `quest` issue](https://github.com/thepianistdirector/renewal-engine/issues?q=is%3Aissue+is%3Aopen+label%3Aquest) and a quest on [Tanduna](https://tanduna.com/projects/renewal-engine/roadmap); the full list of 25 open quests (23 in the six waves, re-planned on 2026-12-09 so each is one substantial piece of work, plus RE-Q02 and RE-Q44) is in [tanduna/quests.json](tanduna/quests.json), and the wave grouping with the map of the 51 earlier quests they replace is in [tanduna/quarter-plan.json](tanduna/quarter-plan.json), and the long-term plan in machine-readable form is in [tanduna/roadmap.json](tanduna/roadmap.json).

**December 2026: record what the app does today.** We define a file that stores how an app answers a set of requests, add cleaners for the values that change on every run (dates, ports, session tokens), replay a recording against a running app, and explain recordings with one worked example. By December 21 anyone can record the example Express 4 app and check a live app against that recording with `renewal capture`. The second wave covers the cases that break real apps: query strings, cookies, errors thrown inside async handlers, "back" redirects and unusual status codes, optional route parameters and submitted form data.
*Waves: Record what the app does today (Dec 8–21); Catch the edge cases that break real apps (Dec 22 – Jan 4).*

**January 2027: find, then change, every line that must move.** Recordings learn to detect their own flakiness, and a starter recording can be drafted from an app's routes. Then `renewal plan` lists every Express 4 call that must change and every risky pattern a person should look at, without editing a file. At the end of the month `renewal apply` makes those edits narrowly, leaves unrelated code alone, gives the same result if run twice, and covers the remaining Express 5 changes (optional route parameters, "back" redirects, form-body parsing and the removed `req.param()`).
*Waves: Find every line that must change (Jan 5–18); Apply the change safely (Jan 19 – Feb 1).*

**February 2027: prove it, and ship v0.1.** The migrated example app boots on Express 5. `renewal verify` runs the old and new app side by side, sorts every difference into "changed on purpose", "regression" or "not measured", plants a deliberate mistake to prove it would notice one, and writes a review and rollback report, also as SARIF for code-scanning tools. That is v0.1. The last two weeks open the project to other people's recipes: a guide for recipe authors, a one-command recipe check, the Zod 3 to 4 recipe, a Truth Score for how many planted mistakes each check catches, opt-in container isolation, the ESLint 8 to 9 spec, and a list of five Express 4 projects for the first pilot upgrades.
*Waves: Prove behavior survived (Feb 2–15, v0.1); Recipes anyone can write (Feb 16 – Mar 1).*

| Wave | Dates | Quests | True once it is done |
|---|---|---|---|
| Start now | open | 2 | Two specs that need nothing else first: the Pydantic v1 to v2 migration and a formal schema for recipe files. |
| 1. Record what the app does today | Dec 8 – Dec 21 | 8 | Anyone can record how the Express 4 example app behaves as a replayable file and check a live app against it. |
| 2. Catch the edge cases that break real apps | Dec 22 – Jan 4 | 9 | Recordings cover query parsing, cookies, async errors, redirects, optional route parameters and form bodies; flaky recordings are detected, and a starter recording can be drafted from an app's routes. |
| 3. Find every line that must change | Jan 5 – Jan 18 | 9 | `renewal plan` lists every Express 4 call that must change and every risky pattern a person must review, without touching any file. |
| 4. Apply the change safely | Jan 19 – Feb 1 | 8 | `renewal apply` rewrites an Express 4 app narrowly and repeatably, covers the remaining Express 5 breaking changes, and the migrated example app boots on Express 5. |
| 5. Prove behavior survived (v0.1) | Feb 2 – Feb 15 | 8 | `renewal verify` runs old and new side by side, flags every changed behavior, proves it catches a planted mistake, and writes a review and rollback report. |
| 6. Recipes anyone can write | Feb 16 – Mar 1 | 9 | An outside contributor can write and check a new recipe with a guide and one command, the Zod 3 to 4 recipe exists, every report carries a Truth Score, and the first pilot projects are lined up. |

![Four stations: recording, a narrow change, a side-by-side comparison and a report with one flagged row](docs/assets/pipeline.png)

## The next 12 months

**December – February: v0.1.** At the end, someone with an Express 4 app can run one command, get a narrow upgrade to Express 5, and read a report that says which behaviors stayed the same, which changed on purpose and which were never measured. No tool gives them that today.

**March – May: v0.2 and Python.** Zod 3 to 4 and ESLint 8 to 9 join Express, the tool drafts a starter recording for apps with few tests, comparisons can run inside containers with no network access, the first Python recipe (Pydantic v1 to v2) ships, and the first five pilot projects receive real upgrade pull requests. At the end, a Python team, or a team whose app has weak tests, can upgrade with the same proof.

**June – August: proven in the wild.** Every report carries a score: how many of ten or more realistic planted mistakes the check caught. The catalog reaches 15 recipes, and 25 volunteer open-source projects receive upgrades through normal pull requests, with the merge rate published (the target is above 70%). At the end, a maintainer can judge from public evidence whether a recipe deserves trust before using it.

**September – November: v1.0.** The recipe format and the protocol other languages plug into are frozen, more than 25 recipes are tested continuously, `renewal audit` points each vulnerable or end-of-life dependency at a verified upgrade, and several upgrades can be chained in one repository with a checkpoint and rollback between steps. At the end, a team can keep a whole JavaScript, TypeScript or Python codebase current with routine pull requests instead of a "migration quarter".

![Two identical machines; a beam from above lands on the one swapped part](docs/assets/fault-check.png)

## In 3 years (end of 2029)

Renewal Engine is how major upgrades ship. Library authors publish a tested recipe alongside each major release, so their users get a reviewed upgrade pull request with behavioral proof within days of the release. The catalog covers more than 200 migrations across JavaScript, TypeScript and Python, with community-maintained support for Go, Ruby and Java (through a bridge to OpenRewrite). Upgrades that span several services or a database schema run as staged, rehearsed steps that keep code rollback separate from data changes that cannot be undone. A public record shows, for each major release of popular libraries, which behaviors really change, built from real recordings rather than from changelogs.

## In 5 years (end of 2031)

Falling behind on dependencies stops being normal. For the libraries the catalog covers, most active projects stay within one major version of current, and security teams clear a vulnerability backlog by merging verified upgrade pull requests instead of scheduling rewrites. Hospitals, public services and small nonprofits that cannot afford a migration team keep their software current on the same terms as large companies, because the tool, the recipes and the proof are free and run on their own machines. The shared behavior record becomes a normal step in a library release: before a maintainer ships a breaking change, they can see which real apps it would affect and how.

![A report window with matching rows and one flagged row](docs/assets/report-mock.png)

## Ground rules for year one

- Nothing merges automatically; a person reviews every migration.
- Your code stays on your machine. No hosted service receives it by default.
- JavaScript and TypeScript first, Python second, before any other language.
- Upgrades across several repositories and database-schema changes wait until single-repository upgrades are proven.

## What must hold for this plan to work

1. Values that change on every run (timestamps, IDs, ports, headers) must never make a comparison flaky, and the cleaners that handle them must stay narrow and explicit.
2. The planted-mistake check must take under 30 seconds per recipe, so maintainers run it on every pull request.
3. Someone outside the project must be able to write a new recipe in under two hours using only the guide.
4. Volunteer open-source pilots must merge more than 70% of proposed upgrades before we grow the catalog further.

## Decisions this plan rests on

Recorded by the project owner on 2026-12-08: the 12-month target and ambition (`2026-12-08-renewal-engine-renewal-engine-north-star-927472`, `2026-12-08-renewal-engine-renewal-engine-ambition-direct-e42e59`), first users (`2026-12-08-renewal-engine-renewal-engine-first-users-19d64f`), the v0.1 proof (`2026-12-08-renewal-engine-renewal-engine-first-release-p-00a521`) and what stays out of scope in year one (`2026-12-08-renewal-engine-renewal-engine-out-of-scope-4ca053`). Images: [docs/assets/IMAGES.md](docs/assets/IMAGES.md).
