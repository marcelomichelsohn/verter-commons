# 06-on-your-computer/: the whole system, tried on the person's computer

## Why this step is here
On their own computer nothing costs anything and nobody else sees a mistake. The first ledger was built and tested on its builder's computer before it went online.

## Read
- **The person's:** `../yours/plan.md`, the parts on `ledger/wrangler.toml` and on `ledger/`.
- **The repository's:** `../../ledger/CONTEXT.md`, the sections "Commands" and "Secrets"; `../../ledger/.dev.vars.example`.
- **Do NOT load:** `../../cast/`, `../../style/`.

## Do
1. In `ledger/wrangler.toml`, set the currency and the time zone the plan names (`LEDGER_CURRENCY`, `LEDGER_TIMEZONE`). Leave the site's name, its address, the database and the file storage for step 07. If the plan calls for changes in the code, make each one now, writing its test first.
2. Run `npm test` in `ledger/`: every test passes. Run `npm run test:wrong`: every deliberately wrong case fails. Show the person the last lines of both.
3. Start the system on their computer, following the "Run locally" row of the Commands table in `ledger/CONTEXT.md`, with three things that row doesn't say:
   - In `.dev.vars`, give `ADMIN_EMAIL` a made-up address, as the comment in the file says.
   - The script `migrate:local` in `ledger/package.json` has to name the same database as `database_name` in `wrangler.toml`. If the two differ, the command fails with "No migrations present": change the script to match, then run it.
   - While `wrangler.toml` names a site address under `routes`, the local site answers every page with a redirect to itself. Start it this way instead of `npm run dev`:

         WRANGLER_SEND_METRICS=false npx wrangler dev --local-upstream localhost:8787

   Sign-in links are printed in the terminal instead of being emailed.
4. The person goes through it in their own browser, reading the words on each page as they go. You say what to try and you don't click for them:
   - sign up as a provider;
   - invite a client, using a second email address;
   - write a made-up agreement and sign it from both sides;
   - change it, and see what the new version says changed;
   - enter a payment, signed in as whoever the agreement makes responsible for it;
   - send a monthly report. The site accepts one only for a month that has ended and in which the revenue share already counts, so it refuses any report on the day the agreement is signed. To see a report go through, enter a second made-up agreement as signed outside the system two or more calendar months back (signed in September, for a report sent in November): the share counts from the first full month after the signing, and that month has to be over.
5. Write down what they stumbled on, and every line of text they say reads wrong. Fix what's broken. For anything they wish worked differently, let the person choose: now, later, or never.

## What comes out
The system running on the person's computer, with the tests passing.

## The person approves
Their own run-through: they did it, and what they saw matches the plan, or they list what doesn't.
