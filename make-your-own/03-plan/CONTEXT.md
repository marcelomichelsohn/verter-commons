# 03-plan/: what will change, file by file

## Why this step is here
A change made before the plan is a change made twice. And a plan tested against one real agreement finds what the questions missed: the first ledger's plan gained fields its form didn't have when it was held against its builder's own first agreement.

## Read
- **This time:** `../yours/what-you-want.md`, `../yours/before.md`.
- **Every time:** `../../CLAUDE.md` (what each folder is); `../../commons/CONTEXT.md`; `../../commons/rules/each-agreement-decides.md` and `defaults.md`; `../../ledger/CONTEXT.md`, the parts "Where the data lives", "Commands" and "Secrets"; `../../ledger/wrangler.toml`; `../../style/CONTEXT.md`; `../../cast/CONTEXT.md`.
- **Do NOT load:** `../../ledger/src/` or `../../ledger/tests/`, except a file a planned change names.

## Do
1. **Hold the agreement form against one real agreement.** Ask the person for an agreement they already have, or the first one they would make. Go through `each-agreement-decides.md` line by line with them: does every part of their agreement have a place? Does the form ask for something their agreements never have? Write only what you find ("an agreement paid partly in weekly produce has no place for a delivery day"), never the names or the amounts.
2. **List every change, by folder:**
   - `commons/`: each rule kept, changed or dropped; the terms of service; the alpha warning; the homepage, the Docs page and the page words; the cost lines; every place that names the first ledger, its admin, its address or its currency.
   - `ledger/wrangler.toml`: the site's name and address, the database, the file storage, the currency, the time zone, where the site runs.
   - `ledger/`: each change in the code, with the test that changes before it. A currency other than the one in `ledger/src/pages/format.js` and a part of the system left out are changes in the code.
   - `style/`: the look kept as it is, or a look of their own (step 09).
   - `cast/`: made-up people or none (step 10).
   - What belongs only to the first ledger and leaves this copy (step 04).
3. **Bring each choice to the person, one at a time:** the options, what each costs or risks, and the one you recommend. Write their answer in their words under the choice. Among them: which date the rules they keep carry in their ledger. The first ledger gave its starting rules one common date and says so at the top of `principles.md`.
4. **Say where the data lives,** as `ledger/CONTEXT.md` says it, and that whoever maintains the system can read it. The person tells you in their own words that the group accepts this, or the plan changes.
5. **Write what is not being done now,** each with what would make it worth doing.
6. **Write what stays out,** from `what-you-want.md`.
7. Write `../yours/plan.md` with the six parts above as headings, and a last one: **What each later step will change**, one line per step from 04 on.

## Comes out
`../yours/plan.md`

## The person approves
The plan, read whole, with their choices in it. Approving the plan doesn't approve any of the changes: each later step ends with its own approval.
