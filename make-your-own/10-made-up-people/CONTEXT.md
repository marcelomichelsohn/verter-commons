# 10-made-up-people/: invented people and agreements, so a visitor sees how it works

## Why this step is here
An empty ledger shows a visitor nothing. The first ledger's builder filled its public page with invented people and agreements, loaded by a program, and every page carries this line at the top: "Names on this website are made up unless stated differently."

**This step was done once, for the first ledger, and its tools still have that ledger's details built into them.** Read the limits below to the person before starting.

## Read
- **The person's:** `../yours/plan.md`, the part on `cast/`.
- **The repository's:** `../../cast/CONTEXT.md`; the comment at the top of each file in `../../cast/tools/` and of `../../ledger/tests/cast/load.test.js`; `../../commons/rules/never-happens.md`, rule 6.
- **Do NOT load:** `../../cast/people/` and `../../cast/agreements/` one by one (`cast/list.md` shows them all on one page); `../../style/`.

## Limits to know first
- `cast/tools/generate.py` names the first ledger's admin as one of its providers, writes every amount in that ledger's currency, and hard-codes its dates in two places: the day it counts back from (`ANCHOR`) and the months that have reports (`REPORT_MONTHS`). These are in its code and have to change.
- `cast/tools/load.js` stops unless the first ledger's admin is among the real accounts, and writes one amount in that ledger's currency. `ledger/tests/cast/load.test.js` has a fixed date (`NOW`) and stand-in accounts under that admin's first name. These have to change with the generator.
- `cast/tools/load.js` writes SQL that only runs on a database with the tables and nothing else in them. The first ledger's builder made a new, empty database for this and left the one with the test records as it was.
- The load keeps the real accounts that already exist. Their rows come from a file kept outside the repository, because real emails are never written into the repository (the comments in `load.js` and `load.test.js` say how).
- How the SQL was run on the live database is not written in this repository. Cloudflare documents a command for it (`wrangler d1 execute` with `--remote`): read its current instructions, and run it first against a copy on the person's computer.

## Do
1. Ask the person whether their ledger shows made-up people at all. If not, write their words in `../yours/approvals.md` and the step is done.
2. Agree with them on who the made-up people are: which trades fit their city or their shared interest, and whether the admin appears among the providers as a real person, as in the first ledger.
3. Change `generate.py`: its lists of people and trades, and what the first limit above names. Change `load.js` and its test as the second limit says. Never edit the files the generator writes. Run it from the repository's top folder: `python3 cast/tools/generate.py`.
4. Run `npm test` in `ledger/`. `tests/cast/load.test.js` loads the made-up people into a fresh database on the person's computer and checks every agreement against the site's own form. It doesn't check that the dates make sense for today: read them in `cast/list.md` yourself.
5. Stop here for the person's approval of `cast/list.md`.
6. Load them into the empty live database, as the limits above describe, with the person present and only when they say so.
7. Right after the load, compare the live homepage with the files, once: `python3 cast/tools/check.py <the site's address>`. Save what it prints in `cast/`, in a file named with the date, and commit it. After real people join, the totals no longer match these files: say so in the README, as the first ledger's does.

## What comes out
`../../cast/` rewritten by the generator; the made-up people on the live site; the check's output committed.

## The person approves
`cast/list.md`, read in full, before anything is loaded.
