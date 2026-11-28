# ledger/: the live system

## What this is
The code that runs one ledger: a Cloudflare Worker with its database (D1) and file storage (R2). Pages read their words from ../commons/ and their look from ../style/.

## Where the data lives
Everything people do (accounts, agreements and their versions, signatures, entries and their corrections, reports and the figures they replaced, listings, sales, messages, impressions, openings, contributions) lives only in this ledger's D1 database. Pictures and attached originals live in R2 (the binding `FILES`; on your own computer, wrangler keeps a local copy). The repo holds the shapes (schema/), never the records. Each person can download their own agreements from their page (`/me/agreements.json`: one JSON file with only the agreements they are one of the two people in).

## Commands
| Action | Command |
|---|---|
| Run locally | copy `.dev.vars.example` to `.dev.vars`, then `npm run migrate:local`, then `npm run dev`; sign-in links are printed in that terminal |
| All tests | npm test |
| The `.wrong` cases (deliberately broken; each must fail) | npm run test:wrong |
| One test | npx vitest run <file> |
| Migrate the local database | npm run migrate:local |
| Migrate the database | WRANGLER_SEND_METRICS=false npx wrangler d1 migrations apply <db> |
| Deploy | WRANGLER_SEND_METRICS=false npx wrangler deploy |

The npm scripts run wrangler with `WRANGLER_SEND_METRICS=false`, because a computer's own wrangler setting overrides `send_metrics = false` in `wrangler.toml`. Run wrangler by hand the same way.

## How the code is laid out
- `src/index.js`: the Worker. Every request: refuse live keys, refuse a POST from another site (except what Stripe sends to `/stripe/webhook`, which carries a signature instead), find who is signed in, send them to /terms until they accept the terms as they read now, then run the route.
- `src/routes/`: one module per area, each exporting its `routes`; all of them are registered in `src/routes/index.js`.
- `src/pages/`: the page frame (with the alpha warning's short line), HTML escaping, forms, markdown, money and dates. `rules.js` shows a rule for people (no field key or default hint, the date with the month by name), on the homepage and on an agreement's page. `format.js` also holds the ledger's clock: `today(env)`, and dates and moments shown in `LEDGER_TIMEZONE` (stored moments stay UTC).
- `src/accounts/`: people, sign-in links and invitation links (each with how long it lasts, in `links.js`), sessions and tokens (only hashes are stored). `terms-version.js`: the version of the terms, a short hash of the text the terms page shows; a person who accepted another version is asked again.
- `src/agreements/`: what the agreement pages share. `read.js` is the one door to an agreement's records (through `openAgreement`; anyone but the two people gets the not-found page); `openForAdmin` lets the admin in only after `openAgreement` has written the opening; `terms-form.js` builds the form from ../commons/rules/each-agreement-decides.md in the order an agreement is made, not one field after another: the price, the money part, what is left with the percentage added (the total is kept as typed; the percentage is worked out from it), and how that total is paid; the revenue share's total is worked out (total minus what the goods are worth), and a line is required when the agreement has the part it belongs to. `readTerms` works every amount out again on the server and refuses what doesn't add up, each refusal tied to its field so the page links to it; a small script shows the same numbers as the provider types. For an agreement signed outside the system it leaves out every requirement and default dated after the day it was signed (`laterThan`). `page.js` draws the agreement's page (where it stands, what happens next for the person looking, the terms, the versions) and the payments-and-units page (corrections keep the line they replace: `liveEntries` in read.js decides what counts); `reports.js` draws the monthly reports page (only the person the agreement names sends; a month sent again keeps the earlier figures). The admin's read-only view (no form, no button, no original) shows all of it.
- `src/guards/`: the checks for the rules; pages call these and never work around them.
- `src/money/`: the money arithmetic, in integer cents (`paid-and-owed.js`: the block at the top of an agreement's page and each month's share; `units.js`: the one count of an agreement's units, read by the agreement's page and the payments-and-units form, and to be read by anything that lists units: agreed, minus sold, used, given and the units sitting in open listings).
- `src/commons.js`: reads every file in ../commons/ the pages use; a missing word throws.
- `src/mail.js`: sends email through Resend.
- `schema/`: the database, one file per change.
- `src/routes/marketplace.js`: listings. A provider lists units of an agreement (through `forParty`, never more than the one count leaves), changes an open listing (units and price at any time, through the same count; the description only until something is sold from it or someone is paying), closes a listing (its unsold units go back) and asks the client for a picture; the client of that agreement adds a picture and a description; anyone signed in sees the marketplace and each listing's page. During the alpha a listing from an agreement with a real person (either of the two not marked made up) can't be bought. 
- `src/routes/checkout.js`: buying. Starting to pay writes a hold, so nobody else can take those units, and opens Stripe's payment page in test mode (`src/stripe.js`); a confirmed payment writes the sale, the 'sale' entry in the agreement, the voucher and the messages to the seller and to the client who delivers, in one batch and once (the payment's reference is unique, so a confirmation that arrives twice writes nothing new). The confirmation comes from Stripe at `/stripe/webhook`, checked by its signature, or from the buyer's own return, which asks Stripe once. The 5% is a payment of its own, offered on the voucher. `src/marketplace/listings.js` holds what the marketplace pages share. `src/marketplace/free-pictures.js` reads the list of free pictures in ../style/public/free-pictures/, which `wrangler.toml` serves as plain files (`[assets]`).
- `src/routes/after-sale.js`: after a sale. Messages between the buyer and the seller, and between the seller and the client who delivers (never the buyer and the client); the client's "to deliver" list, where only the client marks a voucher delivered, once; the seller's sales; impressions (one from each of a purchase's two people, one reply by the person written about, edits shown, the admin's removal shown where the text was).
- `src/routes/contribute.js`: the page behind the line at the top of every page: the cost lines from ../commons/costs.md, the total contributed, and contributing once, every month (a signed-in person, who can stop it) or the 2% a provider is asked for (`src/money/received.js` says what counts). Open to everyone, also before the terms are accepted. `src/routes/providers.js`: the public providers page and the form where a provider writes their own entry.
- `src/routes/settings.js`: a person's settings, opened from the circle at the top right of every page (`src/pages/avatar.js`): their picture (in the file storage; served only to them), changing the email they sign in with (a link goes to the new address, `src/accounts/email-change.js`; an address that already has an account gets no link, and the page reads the same), and signing out.
- `src/routes/admin.js`: the admin's page (every agreement without anything from inside it, and the openings recorded) and opening one, by POST only. The two people aren't shown openings; an email to them is planned, not built. `src/routes/download.js`: the download of your own agreements.
- `tests/`: `never/` for what never happens, `accounts/`, `agreements/`, `results/`, `admin/`, `download/` and `pages/` through the Worker, `money/`. Tests take the words they expect from `words('<area>')`, never typed in, so rewording a line in commons/pages/ doesn't break them.

## What must have tests
- Each item of ../commons/rules/never-happens.md (tests/never/), with a deliberately broken .wrong case that must fail.
- Money: the revenue share above the baseline; units left after a sale; totals on the homepage (never one agreement's amount); which rules an agreement predates. Made-up numbers only.
- Every change to an agreement needs both signatures and produces a diff.
- The agreement form's checks of the hard lines and of the amounts (tests/agreements/validation.test.js, including a total a percentage can't hit exactly), what happens next and the provider signing first (tests/agreements/flow.test.js), signing, changing, payments and units with their corrections (never dated after today or before the signing; tests/agreements/entries.test.js), the original of an agreement signed outside the system, an agreement signed outside before some rules existed (tests/agreements/older-agreement.test.js), and the monthly share (tests/agreements/, tests/results/).
- Someone who is not one of the two people gets the not-found page on every route with an agreement id: one walk over those routes, taken from every module registered in `src/routes/index.js` (tests/agreements/outsiders.test.js), with a .wrong case.
- The terms: a person who has not accepted them, or accepted an older version, is sent to /terms on every route (tests/accounts/terms-walk.test.js, tests/never/07-*).
- Invitations expire (tests/accounts/invitations.test.js); the print switch for sign-in links prints nothing on a host that is not this computer (tests/never/11-*).
- The homepage shows each rule with its date by month name and without a field key (tests/pages/home-rules.test.js).
- The admin's page (tests/admin/): only the admin reaches it; the list shows nothing from inside an agreement; a GET opens nothing; each POST writes one opening before the details, the admin's page lists it, the two people aren't shown it, and the original is never offered; a .wrong case for a read path that skips the opening.
- The download (tests/download/): only your own agreements, no last name, no email, and no opening written.
- The signing day is the ledger's local day (tests/agreements/signing-day.test.js).
- A page that shows records written by another flow is opened in that flow's test: the payments and units page is opened after a sale (tests/marketplace/checkout.test.js).
- Listings (tests/marketplace/): never more units than are left; listed units can't be used, given or agreed away; only the provider lists and closes; only that agreement's client adds a picture; an account made with a plus address of the admin's email is marked made up. Paying, with Stripe stubbed (tests/marketplace/checkout.test.js): units are held while someone pays; a confirmed payment writes everything once, however often it is confirmed; an unsigned or live-mode confirmation writes nothing; the 5% is its own payment and the price stays whole. After a sale (tests/marketplace/after-sale.test.js): who can write to whom, only the client marks a delivery and only once, one impression per purchase from each side, one reply, the admin's removal. Contributing and the providers page (tests/marketplace/contribute-and-providers.test.js): written once, open without an account and before the terms, what the 2% counts, a provider listed only once their entry exists.

## What does NOT need tests
Page layout; the words (they come from commons/); the look; emails' wording.

## Secrets
Stripe test keys and the Resend key are Worker secrets, typed by the admin into Cloudflare. A live Stripe key is refused at startup (tests/never/), and anything Stripe reports outside test mode is refused when it arrives. By name: `STRIPE_SECRET_KEY` (the test secret key; without it the pages say card payments are not set up) and `STRIPE_WEBHOOK_SECRET` (the signing secret of the webhook that points at `/stripe/webhook`, for the events `checkout.session.completed`, `checkout.session.expired` and `invoice.paid`). Set both: without the webhook's secret, a payment is recorded only when the buyer comes back to the site after paying. A payment that arrives after its units are gone writes no sale and marks its hold (`hold.paid_without_units_at`); no page lists those yet, so the admin finds them in the database and returns the payment in Stripe.

By name: `RESEND_API_KEY` (the Resend key) and `MAIL_FROM` (the address emails come from); without both, the pages say email is not set up. `ADMIN_EMAIL` is the admin's email, whose account gets the admin flag. An account made with an address in its plus form (the admin's name, a plus sign and a word, at the same domain) is marked made up. Not secret, in `wrangler.toml` `[vars]`: `LEDGER_CURRENCY` and `LEDGER_TIMEZONE` (an IANA zone like `America/Sao_Paulo`; "today" and every date and moment on a page are in it, and without it the Worker refuses to work out a day). On your own computer, `.dev.vars` holds `LOCAL_PRINT_SIGNIN_LINK` and `ADMIN_EMAIL` (see `.dev.vars.example`); it is never committed.

## Do NOT
- Write a sentence the public reads in code: put it in commons/.
- Add a way to delete an opening (the record that someone outside an agreement looked inside it).
- Log an agreement's details, even in an error.
- Answer a request outside the router in src/index.js: that is where the terms check and the same-site check run.
