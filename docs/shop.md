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

1. The [TypeScript driver](../src/shop/checkpoint.ts) writes tab-delimited sales, a dated closing book and a pinned [Python batch](../fixtures/shop/settle.py) to a fresh temporary directory. The batch reads the old format. Reconcile receipts against the independent TypeScript reference, then convert the sales to JSON Lines. Test the same Python reader on the new input before saving a checkpoint.
2. Remove the book file from this disposable copy. Convert the journal, test the missing-hold mutation and run the proposed closing policy. The interruption mode writes a 17-entry prefix to simulate a partial conversion. It does not interrupt a system write.
3. On mismatch or simulated interruption restore the configuration, journal and book. Require `after` to equal `checkpoint` including file hashes, while `after.input` differs from `original.input`. Replay the receipt calculation and verify the saved journal independently. TypeScript converts and checks the journal. The Python batch only computes receipts. Reject any missing, duplicated, reordered or unequal posting.

Each run starts fresh. Its final state is reported before cleanup. Recovery here uses a live controller with an in-memory snapshot. A process crash, concurrent writes, a real database, deployment orchestration and durable backup recovery are outside this exercise. Python isolated mode limits imports and is not a security sandbox. The CLI accepts no script, repository or data path for this operation.
