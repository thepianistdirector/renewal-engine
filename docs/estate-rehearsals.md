# Preserve the exception an operator remembers

A trade payout can be wrong even when the monthly total matches. A shopkeeper who knows the close calendar can contribute a better test than a maintainer who only sees the code.

Start with the [draft shop checkout](../README.md#rehearse-the-shop-cutoff). The [walkthrough](https://github.com/thepianistdirector/renewal-engine/blob/4a8f506cbffbb3670ca5fadfb940c3ab58dbec98/docs/shop.md) is pinned. Use synthetic local data. A payment instruction is observable in this fixture. No money moves.

## A review from first trace to recovery

1. Run `node dist/shop.js map`. A connected comparison can look perfect because settlement still reads the old closing book. Turn off that adapter with `node dist/shop.js compare fallback`. Inspect attempted reads and failures.
2. Challenge `node dist/shop.js advise winter`. The local decision tree sees two months ending on weekdays. It favors a calendar rule. On March 29 that pays 2.50 too much. March 31 cancels the total difference. Ask the operator which date should carry the reserve.
3. Use `node dist/shop.js window` to test whether moving the feed first would strand a reader. Confirm the dual reader can handle mixed records. The planner cannot tell you when a real queue has drained.
4. Export March 29 and 31 only. A second agent or a person can propose `weekday` offline. Preview the diff, reject a stale reply, preserve the original note and keep the previous file for recovery. A suggested policy can still fail independent checks.
5. Run `node dist/shop.js rehearse calendar` and inspect the stopped stage. Run `node dist/shop.js rehearse interrupt` to interrupt a journal conversion after 17 rows. In both cases compare checkpoint and restored hashes, then check all receipts and posting keys. A successful `weekday` run retains both upgrades in the temporary copy.

## Proposed contributor briefs

These six extensions are for discussion. They have no live IDs, claim rights or completion status. They accompany the [published work](../tanduna/quests.json) without expanding its paths. Each starts from the reviewed shop draft after its dependencies integrate. Pin the new base, check availability and obtain a current brief before implementation. Keep one change per PR. In each case run the named focused test, `pnpm run typecheck`, `pnpm test` and `git diff --check`.

| Wave and related work | First failing case and allowed scope | Reviewer evidence and limits |
| --- | --- | --- |
| 1 · RE-Q54–56 | In `tests/shop.test.ts` add an equal-payout case with a posting sent to the wrong account. Limit any fix to `src/shop/settlement.ts`. | `pnpm exec vitest run tests/shop.test.ts` must name only postings. Matching money alone cannot pass. No real banking data. |
| 2 · RE-Q57–59 | After the contract check, remove the closing samples from model training. Work in `src/shop/adviser.ts` and `tests/adviser.test.ts`. | `pnpm exec vitest run tests/adviser.test.ts` must flag insufficient evidence and identify the missing class. No remote model calls. |
| 3 · RE-Q60–62 | After observing the feed boundary, present a duplicate compatibility cell to `src/shop/window.ts`. Add the case to `tests/window.test.ts`. | `pnpm exec vitest run tests/window.test.ts` must refuse the ambiguous route and recover when the duplicate is removed. No live queue access. |
| 4 · RE-Q63–64 | After capturing a counterexample, reorder proposal fields and change a manual note independently. Limit work to `src/shop/handoff.ts` and `tests/handoff.test.ts`. | `pnpm exec vitest run tests/handoff.test.ts` must preserve equivalent proposal semantics and refuse the changed base. No in-place edit or client write authority. |
| 5 · RE-Q65–69 | Once a compatibility route exists, introduce a duplicate posting with an offsetting amount. Limit changes to `src/shop/checkpoint.ts` and `tests/checkpoint.test.ts`. | `pnpm exec vitest run tests/checkpoint.test.ts` must identify the duplicated key, reject balanced totals and preserve the successful first step. No persistent ledger. |
| 6 · RE-Q70–76 | After the journal check, interrupt at the first and last entries. Use the same checkpoint module and test only. | `pnpm exec vitest run tests/checkpoint.test.ts` must restore hashes with no missing or duplicate entries at either boundary. Do not imply crash-safe storage. |

RE-Q02 remains a documentation-only Pydantic specification. An example could show that forgetting `by_alias=True` changes `userId` to `user_id`. Cite both APIs and the exact versions. The Python shop uses only the standard library. RE-Q44 remains the independent ESLint specification.

## One product, several ways to operate it

The [draft client guide](https://github.com/thepianistdirector/renewal-engine/blob/4a8f506cbffbb3670ca5fadfb940c3ab58dbec98/docs/shop-clients.md) maps the CLI, callable module API and local MCP to `estate.map`, `migration.window`, `migration.plan`, `behavior.compare` and `recovery.rehearse`. The offline report uses the same domain results. A future interface and embedded assistant should display the exact proposal and evidence before requesting a separate write decision.

Keep client sign-in local to Codex, Claude Code, Antigravity, T3 Code or another compatible client. Vendor-specific certification remains untested. The local assistant needs no vendor account. A future hosted app or embedded SDK must have a supported provider route of its own. Show the data selection, provider and price before any remote inference. Require explicit authorization. Never forward a consumer token, infer an API entitlement or silently choose another provider.

For disconnected teams, the versioned Markdown and JSON packet contains selected cases and an editable rule. Retain source, notes and authority locally. In the longer term, rehearse a season in a disposable Rehearsal Worlds environment and share a minimized counterexample through Build Commons only after explicit release. Neither service is required for the local workflow. A standalone shop run establishes no cross-project integration.
