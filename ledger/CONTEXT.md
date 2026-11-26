# ledger/: the live system

## What this is
The code that runs one ledger: a Cloudflare Worker with its database (D1), file storage (R2) and a scheduled check. Pages read their words from ../commons/ and their look from ../style/.

## Where the data lives
Everything people do (accounts, agreements and their versions, signatures, entries, reports, listings, sales, messages, impressions, openings, contributions) lives only in this ledger's D1 database. Pictures and attached originals live in R2. The repo holds the shapes (schema/), never the records. Backup: admin/runbooks/restore.md. Each person can download their own agreements from their page.

## Commands
| Action | Command |
|---|---|
| Run locally | npx wrangler dev |
| All tests | npm test |
| The `.wrong` cases (deliberately broken; each must fail) | npm run test:wrong |
| One test | npx vitest run <file> |
| Migrate the database | npx wrangler d1 migrations apply <db> |
| Deploy | npx wrangler deploy |

## What must have tests
- Each item of ../commons/rules/never-happens.md (tests/never/), with a deliberately broken .wrong case that must fail.
- Money: the revenue share above the baseline; units left after a sale; totals on the homepage (never one agreement's amount); which rules an agreement predates. Made-up numbers only.
- Every change to an agreement needs both signatures and produces a diff.

## What does NOT need tests
Page layout; the words (they come from commons/); the look; emails' wording.

## Secrets
Stripe test keys, the Resend key and the endpoint used to watch the test blockchain are Worker secrets, typed by the admin into Cloudflare. A live Stripe key is refused at startup (tests/never/).

## Do NOT
- Write a sentence the public reads in code: put it in commons/.
- Add a way to delete an opening (the record that someone outside an agreement looked inside it).
- Log an agreement's details, even in an error.
