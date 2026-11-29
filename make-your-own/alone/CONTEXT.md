# alone/: a trial run with nobody answering

## What this is
A way to run steps 01 to 06 with no person: you, the assistant, alone, on one computer. You make up a small ledger, change this copy into it, and get it working locally. It shows that the copy can become a different ledger. It doesn't make anyone's ledger: every decision in it is yours, made up, and nobody approved anything.

Run it only when the person asks for it in so many words, for example "run the trial alone". **NEVER choose it yourself because nobody is answering.** If you are in the guide and the person stops answering, stop and wait.

## What changes from the guide
| In the guide | In the trial |
|---|---|
| The person answers | You make the answer up and write it in `../trial/decisions.md`, with your reason |
| The person approves, and a line goes in `yours/approvals.md` | Nobody approves. Write "done, not approved" for the step in `../trial/log.md` |
| `yours/` holds what the person decided | `yours/` is not touched. Everything the trial writes about itself goes in `../trial/` |
| 02-before | Skipped: a "before" is what people said, and nobody said anything |
| 04: the person's own repository, and a push | No repository, no remote, no push. A branch named `trial` in this copy |
| 05: a fresh reader for the words | Use one if you can start another assistant with no memory; if you can't, write in the log that it wasn't done |
| 06: the person goes through it in their browser | You go through it yourself, with requests to the local site, as far as you can |
| 07 to 12 | Not part of the trial |

## NEVER, in a trial
Nothing leaves this computer, and nothing uses an account. The computer may already be signed in to a real, live site, and one wrong command would overwrite it.
- **NEVER run** `git push`, `wrangler login`, `wrangler deploy`, `wrangler secret`, or any `wrangler` command with `--remote`.
- **NEVER** sign up anywhere, and never ask for or use a key, a token or a password.
- **NEVER write in `yours/`,** and never write an approval anywhere. A trial has none.
- **NEVER leave the trial looking real.** The made-up ledger's name, its `what-you-want.md` and its report each say in their first line that an assistant made it up.

## Do
1. Run `git status` in the repository's top folder. If anything is changed or uncommitted, stop and tell the person: a trial doesn't start on top of someone's unfinished work. If it is clean, make the branch: `git switch -c trial`.
2. **Step 01, alone.** Read what `../01-what-you-want/CONTEXT.md` tells you to read. Then answer `../01-what-you-want/questions.md` yourself, for a made-up group that differs from the first ledger: another name, another city or shared interest, a made-up admin, another time zone, and at least one rule changed. Decide as a real small group would. Don't pick an answer only because it is the least work, and don't change something only to make work. Write `../trial/what-you-want.md` with the headings step 01 lists, and each decision in `../trial/decisions.md`: what you decided, what the other options were, why.
3. **Step 03, alone.** Do what `../03-plan/CONTEXT.md` says, without its point 2 (there is no real agreement to check against) and deciding its choices yourself. Write `../trial/plan.md`.
4. **Step 04, in part.** Only its points 6 and 7: the ignored settings file, and `npm install`. Commit `make-your-own/trial/` on the branch.
5. **Step 05, alone.** Do what `../05-rules-and-words/CONTEXT.md` says, reading `../trial/plan.md` where it says `../yours/plan.md`. Every rule you change follows that step's order: the test first, with its deliberately wrong case, then the code.
6. **Step 06, alone.** Do its points 1 to 3 as written. If something already listens on port 8787, use another port, in both places of the command. Then go through the list of its point 4 yourself, sending the site the requests a browser would send. Two things help: the site refuses a form that doesn't come from one of its own pages, so send the `Origin` and `Referer` a browser sends; and each sign-in link is printed in the terminal the site runs in. Write in the log what each action answered. When you are done, stop the site by its own process id, and check that nothing of yours is still running.
7. Commit on the branch after each step, saying what changed in plain words.
8. Write `../trial/report.md`:
   - first line: that an assistant made this ledger up, alone, as a trial, and the date;
   - the decisions, one line each;
   - what changed in the copy (`git diff --stat main...trial`);
   - the last lines of `npm test` and of `npm run test:wrong`;
   - each action of the run-through, and whether it worked;
   - where you got stuck, with the file and the line of the guide;
   - what it would take to make it a real ledger: a person's answers and approvals from step 01, and everything from step 07 on.
9. Tell the person where the report is, and these two commands: `git switch main` brings the copy back as it was, and `git branch -D trial` removes the trial.

## What comes out
A branch named `trial`, with the copy changed into the made-up ledger and its tests passing, and `make-your-own/trial/` with `decisions.md`, `what-you-want.md`, `plan.md`, `log.md` and `report.md`. The main line of the copy is as it was.

## What a trial doesn't show
That any group wants this ledger, that it works online, or that anyone approved a word of it.
