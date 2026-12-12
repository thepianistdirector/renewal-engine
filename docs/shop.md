# Can the old book be switched off?

A fictional shop settles a trade sale and a retail sale every day of Q1 2024. Its old book withholds 250 cents from trade payouts on three closing dates. A new implementation can match every payment by consulting the very book we want to retire.

From this draft checkout use Node 22+ and pnpm. The data and code in [shop/1](../src/shop/settlement.ts) are original AGPL-3.0-only examples. After installation the rehearsal uses no network, credentials, customer files or bank.

```sh
pnpm install --frozen-lockfile
pnpm run build
node dist/shop.js compare weekday
```

Inspect these runs separately. Add `--json` for every transaction discrepancy.

| Rule | What the reviewer should see | Exit |
| --- | --- | --- |
| `fallback` | Connected receipts match. Deny access to the old book and inspect the attempted reads and errors. | 1 |
| `none` | Withhold nothing. The negative control must detect all three affected payouts. | 1 |
| `calendar` | January and February agree. In March the reserve moves from Friday 29 to Sunday 31. | 1 |
| `weekday` | Use the last Monday–Friday date. All declared receipts agree and the replacement never consults the old book. | 0 |

Each run makes fresh observations of the same 182 sales and three invalid amounts. Compare paid cents, error code and ordered posting instructions. Check individual entries even if monthly totals agree. A missing control or incomplete matching sample is inconclusive (2). The cutoff denies the candidate's in-memory book adapter. It does not stop an external system. Reference and replacement share the receipt builder. A common error there could escape. Nothing here establishes holiday handling, production reliability, actual transfers or correctness outside this season.

## Challenge the local assistant

Run `node dist/shop.js map` to see the dependency observed in this fixture. Then try `node dist/shop.js advise winter` (expected exit 1). A local decision tree learns whether to hold money from 120 valid sales in January and February. Both months close on weekdays, so two rules fit the examples equally well. Calendar end wins the tie. The engine checks the proposal on the full season and shows where it fails.

Review the two March counterexamples with the shopkeeper. If the closing book is right, run `node dist/shop.js advise reviewed` to include March. Check that the tree now proposes `weekday`. The second run has zero held-out sales. It demonstrates a fit to approved examples and cannot predict handling of future holidays.

The model learns a binary hold decision using three built-in features. It selects only from known policies. The amount is fixed in the fixture. Nothing is applied automatically. No hosted model, account, API key or per-call charge is involved.

## Keep the first upgrade

The compiled driver needs a trusted local `python3` on PATH. Reference run on Node 24.22.3 and Python 3.12.14, with no Python packages. From this branch run the following commands separately after building.

| Command | Expected evidence |
| --- | --- |
| `node dist/shop.js rehearse calendar` | Exit 1. Inspect the March 29 and 31 payout and posting differences. Step two stops. |
| `node dist/shop.js rehearse interrupt` | Exit 2. Stop after converting 17 journal entries, restore the old journal and verify every key and amount. |
| `node dist/shop.js rehearse weekday` | Exit 0. With the book file absent, check 185 receipts and retain both upgrades in the rehearsal. |

1. The [TypeScript driver](../src/shop/checkpoint.ts) writes tab-delimited sales and a dated closing book to a fresh temporary directory. The script digest covers the pinned [Python batch](../fixtures/shop/settle.py) verified on every run and sent to Python on standard input. The batch reads the old format. Reconcile receipts against the independent TypeScript reference, then convert the sales to JSON Lines. Test the same Python reader on the new input before saving a checkpoint.
2. Remove the book file from this disposable copy. Convert the journal, test the missing-hold mutation and run the proposed closing policy. The interruption mode writes a 17-entry prefix to simulate a partial conversion. It does not interrupt a system write.
3. On mismatch or simulated interruption restore the configuration, journal and book. Require `after` to equal `checkpoint` including file hashes, while `after.input` differs from `original.input`. Replay the receipt calculation and verify the saved journal independently. TypeScript converts and checks the journal. The Python batch only computes receipts. Reject any missing, duplicated, reordered or unequal posting.

Each run starts fresh. Its final state is reported before cleanup. Recovery here uses a live controller with an in-memory snapshot. A process crash, concurrent writes, a real database, deployment orchestration and durable backup recovery are outside this exercise. Python isolated mode limits imports and is not a security sandbox. The CLI accepts no script, repository or data path for this operation.

## Pass two counterexamples to another reviewer

In a fresh directory, use the built CLI by absolute path. This example starts at the project root in a POSIX shell.

```sh
shop="$PWD/dist/shop.js"
cd "$(mktemp -d)"
node "$shop" init policy.json
node "$shop" export policy.json packet 2024-03-29/trade 2024-03-31/trade
node "$shop" preview policy.json packet/proposal.json
```

The initial preview exits 1. Examine the four field differences. The packet contains a Markdown guide, selected evidence and an editable JSON proposal. Only share the packet if authorized. The private policy note stays local. A SHA-256 digest of the whole source policy travels with the proposal to detect stale edits. This digest is neither a signature nor protection for sensitive content. Use synthetic data only.

A person or a different agent can edit `rule` in `packet/proposal.json` from `calendar` to `weekday` offline. Return just that file. Preview the proposed edit locally against the full season. Inspect the diff, the 185 cases and the three negative controls. No network or MCP client is required.

```sh
node "$shop" preview policy.json packet/proposal.json
```

If you agree, copy the displayed reviewId into the prompt. Acceptance creates a separate policy. The check then runs the Python rehearsal.

```sh
read -r review
node "$shop" accept policy.json packet/proposal.json "$review" next.json
node "$shop" check next.json
```

Keep using `policy.json` to reject or undo the choice. A changed source, even a hand-edited note, requires a fresh export. A different correction requires a fresh preview. Never treat a review ID as human authentication. The local operator controls writes. Use trusted directories and small regular JSON files (up to 64 KiB). Creation is exclusive. If an export stops halfway, inspect the partial folder and retry with a fresh name.

See [client operations](shop-clients.md) for the module API, local MCP transport and permission boundaries.

## Which component can change first?

Run `node dist/shop.js window`. Treat the Node sales producer and Python batch reader as independently released components in one isolated fixture. The command tries nine combinations. Each feed carries all 185 synthetic transactions. The mixed feed runs twice with opposite starting formats. Each transaction appears once as a tab record and once as JSON. The matrix shows the lower match count and blocks either failure. Incompatible readers explicitly refuse a layout. A Python startup failure is inconclusive.

Look for this safe sequence of observed combinations.

1. Start with tab sales and the old reader.
2. Introduce a reader that accepts both encodings while the feed is still tabular.
3. Rehearse mixed traffic. Keep the dual reader during the entire transition.
4. Move to JSON Lines and verify there are no tab records left before retiring dual support.
5. Test the new reader alone. For rollback, restore the dual reader before reintroducing tab data.

The planner must refuse a route if the mixed stage loses even one receipt. It models the boundary between repositories without opening a second repository. It cannot observe a live queue or establish how long production traffic would take to drain.

## Review the result without a development environment

Run `node dist/shop.js report review.html` after building. Use a new path. The driver reruns all three recovery scenarios and the compatibility window. Open the resulting standalone HTML with a local browser. Switch among the wrong rule, interruption and correction. Expand the hashes to check that the input conversion survived. Print to see all three scenarios together.

This full synthetic review includes fixture findings and runtime versions. For a limited handoff, use the explicitly selected cases in the packet instead. No customer data or untrusted HTML input is supported.
