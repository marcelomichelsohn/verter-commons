# 05-rules-and-words/: the rules, the terms and every word the public reads

## Why this step is here
The pages read these files and the code enforces them, so the words come before anything else is built on them. The first ledger wrote its rules and its terms before its first page.

## Read
- **This time:** `../yours/plan.md`, the part on `commons/`.
- **Every time:** `../../commons/CONTEXT.md`; `../../commons/voice.md`; `../../commons/rules/text-only.md`.
- **Do NOT load:** `../../style/`, `../../cast/`; `../../ledger/src/`, unless a failing test names a file there.

## Do
1. Find every place that names the first ledger, its admin, its address or its currency. Run in the repository's top folder:

       grep -rn -e "Marcelo" -e "Verter" -e "vertercommons" -e 'R\$' commons/ README.md

   Settle each line with the plan: reword it, keep it, or ask the person.
2. Change the rules one file at a time, in `commons/rules/`. A line that sets a new or changed rule ends with `in force since:` and the day the person approves it, written yyyy-mm-dd. Rules they keep carry the date the plan says.
3. After each rules file, run `npm test` in `ledger/`. A test that fails under `tests/never/` or `tests/money/` means one of two things. Either the file lost the form the system reads (`commons/CONTEXT.md`, "Rules for writing here"): fix the file. Or the code still follows the old rule: change the test first, together with its deliberately wrong case (`npm run test:wrong` shows every wrong case failing), and only then the code. `text-only.md` lists the rules the system doesn't check.
4. Change `terms-of-service.md` and `alpha-warning.md` together, in one go. The system works out one version from the two texts, and a changed word asks everyone to accept the terms again.
5. Change the homepage (`commons/homepage/`), the Docs page (`commons/docs/`) and the page words (`commons/pages/`). The tests take the words they expect from `commons/pages/`, so rewording a line there doesn't break them. A word that a page needs and doesn't find stops that page with an error.
6. Write the person's own cost lines in `commons/costs.md`, in the form the file describes. The top of every page shows their sum.
7. Rewrite the top of `../../README.md` for this ledger: what it is and where it stands, saying only what exists.
8. Before the person reads any of it, give each changed file alone to an assistant with no memory of this work. Ask it for the sentences nobody would say aloud and for anything that promises more than the system does. Apply what it finds, or tell the person which finding you didn't apply and why.
9. Commit one group of files at a time: the rules, the terms with the alpha warning, the pages.

## Comes out
`../../commons/` changed, `npm test` passing, every wrong case failing.

## The person approves
`commons/rules/never-happens.md` and `commons/terms-of-service.md`, each read whole, each approved by name. The rest of the words they read on the rendered pages in step 06.
