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
