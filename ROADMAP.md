# What would make an upgrade worth merging?

A reviewer should be able to inspect a small patch, replay the same requests, see a deliberate mistake fail and restore the original behavior. The goal is a review in an afternoon. We have no timing or adoption results yet.

[Try the current CLI](README.md#try-the-example) · [Merged work](PROGRESS.md) · [Live quests](https://tanduna.com/projects/renewal-engine/quests) · [Machine-readable plan](tanduna/roadmap.json)

## Six demonstrations and two independent specifications

These are target windows, starting December 2026. A date never unlocks a dependency. Each number below abbreviates a stable RE-Q ID. See [quest contracts](tanduna/quests.json) for the exact paths, test commands, exclusions and first failing check.

| Window | Quests | Demonstration for the reviewer |
| --- | --- | --- |
| Dec 8–21 | 54–56 | Replay eight baseline requests. Change one redirect and identify its field. Add query, cookie and async error probes. |
| Dec 22–Jan 4 | 57–59 | Flag a flaky value, compare form and route behavior and draft cases from static routes. |
| Jan 5–18 | 60–62 | Inspect exact source spans. Rewrite snippets twice, preserve unrelated bytes and leave ambiguous calls for review. |
| Jan 19–Feb 1 | 63–64 | Preview a diff without writing. Apply it on a copy, repeat for an empty diff and locate unresolved risks. |
| Feb 2–15 | 65–69 | Compare both processes, reject 302, remove the test to expose lost sensitivity and rehearse rollback from the report. Target v0.1. |
| Feb 16–Mar 1 | 70–76 | Reject a faulty community recipe, try Zod, remove one of five fault detectors and show the escape. Test optional isolation and CI separately. Pilot work needs authorization. |
| Independent | 02 | Pin Python and Pydantic, cite five changes and show which observable value would catch a broken patch. |
| Independent | 44 | Pin ESLint 8 and 9 and compare expected file and rule selections under flat config. |

Tanduna keeps the last two specifications in their original publications. The [quarter map](tanduna/quarter-plan.json) groups them with related work and preserves 51 replacement records. The 25 active tasks count once each. GitHub issue numbers often describe an earlier slice.

**Integration order.** Keep published prerequisites. In addition, exercise Q68 with Q64 review locations, include Q58 stability evidence before the Q69 walkthrough and wait for the Q69 release baseline before Q76 field work. These review checks supplement the live graph. Q65 can test two small servers before the full transform exists. Q66 owns fault sensitivity, Q67 owns CLI exit codes and Q68 owns report rendering. A local study grants no permission for outreach.

## Twelve months of targets

1. **Dec–Feb · Review one Express upgrade.** Reproduce the five API changes against 4.21.2 and 5.1.0. Require a clean comparison, a rejected wrong status and an inconclusive result for a missing probe. Restore source and runtime and rerun the baseline. List unmeasured behavior.
2. **Mar–May · Bring the same check to Python.** Target v0.2 with Pydantic, Zod and ESLint. Each needs a pinned fixture and a detected mutation. Have a maintainer edit an automatically drafted recording. Demonstrate network isolation with a live negative check. Aim for five authorized pilot proposals.
3. **Jun–Aug · Judge the evidence.** Offer 15 recipes with at least ten meaningful mutations each. Report detected over attempted faults, list escapes and separate harness errors. The Truth Score measures this fault set only. Target 25 consenting projects. Count merged, declined and pending proposals at a stated cutoff.
4. **Sep–Nov · Chain upgrades with checkpoints.** Target v1.0, stable recipe and language interfaces and more than 25 continuously mutation-tested recipes across JS, TS and Python. Show one interrupted chain recovering its last checkpoint. Map an end-of-life or vulnerable dependency to a tested path or explicitly report no coverage.

Aim for **over 70%** merged pilot proposals by year end. Count one initial upgrade proposal per consenting project, including pending and declined proposals in the denominator. With 25 proposals that takes at least 18 merges. With zero proposals the rate is undefined.

## Beyond year one

By late 2029, aim for more than 200 tested migrations and library authors shipping recipes alongside releases. Explore community Go, Ruby and Java adapters and an OpenRewrite bridge. Cross-service or database work must wait for single-repository proof and separate data recovery rehearsals.

By late 2031, measure whether most participating projects stay within one major release. Give authors consented examples to check before release and small teams a free local workflow.

[Owner decisions](AGENTS.md) keep review human, source local by default and year one focused on single repositories. No automatic merges, production changes or hosted uploads by default.
