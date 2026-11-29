# 06-on-your-computer/: the whole system, tried on the person's computer

## Why this step is here
On their own computer nothing costs anything and nobody else sees a mistake. The first ledger was built and tested on its builder's computer before it went online.

## Read
- **This time:** `../yours/plan.md`, the parts on `ledger/wrangler.toml` and on `ledger/`.
- **Every time:** `../../ledger/CONTEXT.md`, the parts "Commands" and "Secrets"; `../../ledger/.dev.vars.example`.
- **Do NOT load:** `../../cast/`, `../../style/`.

## Do
1. In `ledger/wrangler.toml`, set the currency and the time zone the plan names (`LEDGER_CURRENCY`, `LEDGER_TIMEZONE`). Leave the site's name, its address, the database and the file storage for step 07. If the plan names changes in the code, make each one now, its test first.
2. Run `npm test` in `ledger/`: every test passes. Run `npm run test:wrong`: every deliberately wrong case fails. Show the person the last lines of both.
3. Start the system on their computer, following the "Run locally" row of the Commands table in `ledger/CONTEXT.md`. Sign-in links are printed in the terminal instead of being emailed.
4. The person walks through it in their own browser. You say what to try and you don't click for them:
   - sign up as a provider;
   - invite a client, using a second address;
   - write a made-up agreement and sign it from both sides;
   - change it, and see what the new version says changed;
   - enter a payment, and send a monthly report as the person the agreement names for it.
5. Write down what they stumbled on. Fix what is a fault. What is a wish goes to the person as a choice: now, later, or never.

## Comes out
The system running on the person's computer, with the tests passing.

## The person approves
Their own walk: they did it, and what they saw matches the plan, or they list what doesn't.
