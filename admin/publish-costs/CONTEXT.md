# admin/publish-costs/: publish what running it costs

## What this is
Keeping `commons/costs.md` accurate. Its cost lines add up to the monthly cost shown at the top of every page and listed on the contribute page (`/contribute`).

## Load
- `commons/costs.md`.
- The bills: Cloudflare, Resend, Stripe, the domain.

## Do NOT load
- `ledger/src/` (the reader is `costs()` in `ledger/src/commons.js`; open it only if the tests fail on a cost line).
- The database: the total contributed is read from it automatically, and this file doesn't affect it.

## Steps
1. For each company, check its bill. A line stays at R$ 0.00 until the company sends its first bill.
2. Change the amounts. Every line that starts with `- ` is read as a cost, in this form: `- what it is (who is paid): R$ 12.34`, with a period and two decimal places. Put no other line starting with `- ` in the file.
3. A line whose name has the word "estimated" counts as an estimate, and the top of every page says how much of the cost is estimated. A test expects at least one such line, the maintenance line (see step 5).
4. The domain's line is the yearly price divided by 12, in reais at Brazil's Central Bank exchange rate on the day it was paid. When you renew it, update the line and the sentence above it that gives the price, the day and the rate.
5. Maintenance stays an estimate until actual hours have been tracked for a few months; then change it to match. Take "estimated" out of its name only once it is no longer an estimate, and change the test from step 3 in the same commit.
6. In `ledger/`: `npm test`. Run on 2026-11-29: all tests passed. A line it can't read fails the tests, naming the line.
7. Put it live: `WRANGLER_SEND_METRICS=false npx wrangler deploy`. Not run when this was written. The file is built into the Worker, so the site shows the old numbers until this runs.
8. Commit `commons/costs.md`.

## What only you decide
That each number matches its bill. Nothing checks the file against the bills.

## The one check
On the live site, `/contribute` lists each line with the amount you wrote, and the cost at the top of any page equals their total.
