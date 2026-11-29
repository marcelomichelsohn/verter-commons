# 03-plan/: what will change, file by file

## Why this step is here
A change made before the plan is a change made twice. And a plan tested against one real agreement finds what the questions missed: when the first ledger's plan was checked against one real agreement, its agreement form gained fields.

## Read
- **The person's:** `../yours/what-you-want.md`, `../yours/before.md`.
- **The repository's:** `../../CLAUDE.md` (what each folder is); `../../commons/CONTEXT.md`; `../../commons/rules/each-agreement-decides.md` and `defaults.md`; `../../ledger/CONTEXT.md`, the sections "Where the data lives", "Commands" and "Secrets"; `../../ledger/wrangler.toml`; `../../style/CONTEXT.md`; `../../cast/CONTEXT.md`.
- **Do NOT load:** `../../ledger/src/` or `../../ledger/tests/`, except a file a planned change names.

## Do
1. **Find every place that names the first ledger,** its admin, its address or its currency. Run in the repository's top folder:

       grep -rl --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.wrangler -e "Marcelo" -e "Verter" -e "vertercommons" -e 'R\$' -e "BRL" .

   It prints the files, not the lines: there are too many lines to read at once, and many are comments in the code. The list tells you which files the plan has to cover.
2. **Check the agreement form against one real agreement.** Ask the person for an agreement they already have, or the first one they would make. Go through `each-agreement-decides.md` line by line with them: does every part of their agreement have a place? Does the form ask for something their agreements never have? Write only what you find ("an agreement paid partly in weekly produce has no place for a delivery day"), never the names or the amounts.
3. **List every change, by folder:**
   - `commons/`: each rule kept, changed or dropped; the terms of service; the alpha warning; the homepage, the Docs page and the wording on every other page; the cost lines; every place that names the first ledger, its admin, its address or its currency.
   - `ledger/wrangler.toml`: the currency and the time zone (changed in step 06); the site's name and address, the database, the file storage and where the site runs (changed in step 07, not before).
   - `ledger/`: each change in the code, with the test that changes before it. Two things count as changes in the code: a currency other than the one in `ledger/src/pages/format.js`, and leaving out any part of the system.
   - `style/`: the look kept as it is, or a look of their own (step 09).
   - `cast/`: made-up people or none (step 10).
   - What belongs only to the first ledger and is removed from this copy (step 04).
4. **Bring each choice to the person, one at a time:** the options, what each costs or risks, and the one you recommend. Write their answer in their words under the choice. One of these choices is the "in force since" date that the rules they keep unchanged will show in their ledger. The first ledger gave its starting rules one common date and says so at the top of `../../commons/rules/principles.md`. Tell the person what a common date costs: an agreement entered as signed outside the system before that date is held to none of the rules they keep, because those rules all carry that date and an agreement is held only to the rules in force when it was signed (`ledger/CONTEXT.md` says how the form leaves the later ones out).
5. **Say where the data lives,** as `ledger/CONTEXT.md` says it, and that whoever maintains the system can read it. The person tells you in their own words that the group accepts this, or the plan changes.
6. **Write what is not being done now,** each with what would make it worth doing.
7. **Write what stays out,** from `what-you-want.md`.
8. Write `../yours/plan.md` with points 1 to 7 as its headings, and a last one: **What each later step will change**, one line per step from 04 on.

## What comes out
`../yours/plan.md`

## The person approves
The plan, read in full, with their choices in it. Approving the plan doesn't approve any of the changes: each later step ends with its own approval.
