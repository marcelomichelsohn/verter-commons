# 12-open/: the ledger opens to people

## Why this step is here
When a repository becomes public, every commit it ever had becomes public with it, not only the files of the last day. And a ledger people have joined can't be quietly taken back.

**This step is written from the first ledger's plan.** On November 29, 2026, when this guide was written, the first ledger had not yet done it. Tell the person so.

## Read
- **This time:** `../yours/plan.md`; `../yours/walks/`.
- **Every time:** `../../README.md`; `../../admin/CONTEXT.md`; `../../commons/costs.md`; `../../commons/alpha-warning.md`.
- **Do NOT load:** `../../ledger/src/`.

## Do
1. **The README.** Its first lines say what this ledger is, its address, where it stands today and what is in the folder, with nothing that isn't true yet. Give it to a fresh reader first, as in step 05.
2. **The costs.** The person checks each line of `commons/costs.md` against the bills they have. A line with no bill yet stays at zero.
3. **The admin's jobs.** Read `../../admin/CONTEXT.md` with the person, job by job, so they know what only they decide. The jobs marked there as not written yet are written when the work first needs them.
4. **If the repository is going public, read its whole history first.** Give an assistant with no memory of this work every commit (`git log -p`), not only today's files, and ask it for: a real person's name, agreement, amount or email, other than what that person agreed to show; a key, token or password; anything the person told you stays out. The person reads what it finds. A finding in an old commit means the history is fixed before anything becomes public.
5. **Clone it fresh.** In a new folder, clone the repository, run `npm install` and `npm test` in `ledger/`, and open the README there. What fails there fails for everyone who copies it.
6. **Open it.** The person says the word, and it can be two different words on two different days: the repository becomes public; the first people are invited.

## Comes out
A ledger people can join, and a repository someone else can copy in turn. `make-your-own/` goes with it, with `yours/` as the record of how this one was made.

## The person approves
The word that opens it. Nothing in the steps before this one is that word.
