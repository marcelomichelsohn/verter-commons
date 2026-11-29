# 10-made-up-people/: invented people and agreements, so a visitor sees how it works

## Why this step is here
An empty ledger shows a visitor nothing. The first ledger filled its public page with invented people and agreements, loaded by a program, and every page says at the top that names are made up unless stated differently.

**This step was done once, for the first ledger, and its tools still carry that ledger inside them.** Read the limits below to the person before starting.

## Read
- **This time:** `../yours/plan.md`, the part on `cast/`.
- **Every time:** `../../cast/CONTEXT.md`; the comment at the top of each file in `../../cast/tools/` and of `../../ledger/tests/cast/load.test.js`; `../../commons/rules/never-happens.md`, rule 6.
- **Do NOT load:** `../../cast/people/` and `../../cast/agreements/` one by one (`cast/list.md` shows them all on one page); `../../style/`.

## The limits, said first
- `cast/tools/generate.py` names the first ledger's admin as one of its providers, writes every amount in that ledger's currency, and counts its made-up months back from one fixed day (`ANCHOR`). These are in its code and have to change.
- `cast/tools/load.js` writes SQL that only runs on a database with the tables and nothing else in them. The first ledger made a new, empty database for this and left the one with its test records as it was.
- The load keeps the real accounts that already exist. Their rows come from a file outside the repository, because their emails are never written in it (the comments in `load.js` and `load.test.js` say how).
- How the SQL was run on the live database is not written in this repository. Cloudflare documents a command for it (`wrangler d1 execute` with `--remote`): read its current instructions, and run it first against a copy on the person's computer.

## Do
1. Ask the person whether their ledger shows made-up people at all. If not, write their words in `../yours/approvals.md` and the step is done.
2. Agree with them who the made-up people are: which trades fit their place or their shared interest, and whether the admin appears among the providers as a real person, as in the first ledger.
3. Change `generate.py`: its lists of people and trades, and what the first limit above names. Never edit the files it writes. Run it from the repository's top folder: `python3 cast/tools/generate.py`.
4. Run `npm test` in `ledger/`. `tests/cast/load.test.js` loads the made-up people into a fresh database on the person's computer and checks every agreement against the site's own form.
5. Stop here for the person's approval of `cast/list.md`.
6. Load them into the empty live database, as the limits above describe, with the person present and only on their word.
7. Right after the load, compare the live homepage with the files, once: `python3 cast/tools/check.py <the site's address>`. Save what it prints in `cast/`, in a file named for the day, and commit it. After real people join, the totals no longer match these files: say so in the README, as the first ledger's does.

## Comes out
`../../cast/` rewritten by the generator; the made-up people on the live site; the check's output committed.

## The person approves
`cast/list.md`, read whole, before anything is loaded.
