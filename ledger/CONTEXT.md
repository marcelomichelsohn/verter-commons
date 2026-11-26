# ledger/: the live system

## What this is
The code that runs one ledger: a Cloudflare Worker with its database (D1), file storage (R2) and a scheduled check. Pages read their words from ../commons/ and their look from ../style/.

## Where the data lives
Everything people do (accounts, agreements and their versions, signatures, entries, reports, listings, sales, messages, impressions, openings, contributions) lives only in this ledger's D1 database. Pictures and attached originals live in R2 (the binding `FILES`; on your own computer, wrangler keeps a local copy). The repo holds the shapes (schema/), never the records. Backup: admin/runbooks/restore.md. Each person can download their own agreements from their page.

## Commands
| Action | Command |
|---|---|
| Run locally | copy `.dev.vars.example` to `.dev.vars`, then `npm run migrate:local`, then `npx wrangler dev`; sign-in links are printed in that terminal |
| All tests | npm test |
| The `.wrong` cases (deliberately broken; each must fail) | npm run test:wrong |
| One test | npx vitest run <file> |
| Migrate the local database | npm run migrate:local |
| Migrate the database | npx wrangler d1 migrations apply <db> |
| Deploy | npx wrangler deploy |

## How the code is laid out
- `src/index.js`: the Worker. Every request: refuse live keys, refuse a POST from another site, find who is signed in, send them to /terms until they accept, then run the route.
- `src/routes/`: one module per area, each exporting its `routes`; all of them are registered in `src/routes/index.js`.
- `src/pages/`: the page frame (with the alpha warning's short line), HTML escaping, forms, markdown, money and dates.
- `src/accounts/`: people, sign-in links, sessions and tokens (only hashes are stored).
- `src/agreements/`: what the agreement pages share. `read.js` is the one door to an agreement's records (through `openAgreement`; anyone but the two people gets the not-found page); `terms-form.js` builds the form from ../commons/rules/each-agreement-decides.md and checks the hard lines; `page.js` and `reports.js` draw the agreement's page.
- `src/guards/`: the checks for the rules; pages call these and never work around them.
- `src/money/`: the money arithmetic, in integer cents (`paid-and-owed.js`: the block at the top of an agreement's page and each month's share).
- `src/commons.js`: reads every file in ../commons/ the pages use; a missing word throws.
- `src/mail.js`: sends email through Resend.
- `schema/`: the database, one file per change.
- `tests/`: `never/` for what never happens, `accounts/`, `agreements/`, `results/` and `pages/` through the Worker, `money/`.

## What must have tests
- Each item of ../commons/rules/never-happens.md (tests/never/), with a deliberately broken .wrong case that must fail.
- Money: the revenue share above the baseline; units left after a sale; totals on the homepage (never one agreement's amount); which rules an agreement predates. Made-up numbers only.
- Every change to an agreement needs both signatures and produces a diff.
- The agreement form's checks of the hard lines, signing, changing, entries, the original of an agreement signed outside the system, and the monthly share (tests/agreements/, tests/results/).
- Someone who is not one of the two people gets the not-found page on every route with an agreement id: one walk over those routes (tests/agreements/outsiders.test.js), with a .wrong case.

## What does NOT need tests
Page layout; the words (they come from commons/); the look; emails' wording.

## Secrets
Stripe test keys, the Resend key and the endpoint used to watch the test blockchain are Worker secrets, typed by the admin into Cloudflare. A live Stripe key is refused at startup (tests/never/).

By name: `RESEND_API_KEY` (the Resend key) and `MAIL_FROM` (the address emails come from); without both, the pages say email is not set up. `ADMIN_EMAIL` is the admin's email, whose account gets the admin flag. On your own computer, `.dev.vars` holds `LOCAL_PRINT_SIGNIN_LINK` and `ADMIN_EMAIL` (see `.dev.vars.example`); it is never committed.

## Do NOT
- Write a sentence the public reads in code: put it in commons/.
- Add a way to delete an opening (the record that someone outside an agreement looked inside it).
- Log an agreement's details, even in an error.
- Answer a request outside the router in src/index.js: that is where the terms check and the same-site check run.
