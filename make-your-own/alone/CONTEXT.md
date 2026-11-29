# alone/: a trial run with nobody answering

## What this is
A way to run steps 01 to 06 without the person: you, the assistant, alone, on one computer. You make up a small ledger, turn a second copy of this repository into it, and get it working locally. It shows that the copy can become a different ledger. It doesn't build a real ledger for anyone: you make up every decision in it, and nobody approves any of it.

Run it only when the person asks for it explicitly, for example "run the trial alone". **NEVER start it on your own. If the person stops answering, that is not a request for it:** stop and wait.

## The lock, before anything else
The trial doesn't run in the person's copy. It runs in a second copy that can't push anywhere and can no longer reach any live site. Set that up first, and do nothing else until every check passes.

1. Run `git status` in the repository's top folder. If anything is changed or uncommitted, stop and tell the person: a trial doesn't start from someone's unfinished work.
2. Make the second copy next to this one. With this repository's folder name in place of `<folder>`, run from the top folder:

       git clone . ../<folder>-trial

   From here on, work only in `../<folder>-trial`: open this same file there, `make-your-own/alone/CONTEXT.md`, and go on from point 3. Every other path in this file that starts with `../` is relative to this file's folder and means that path inside the trial copy, never in the person's copy. **NEVER change a file in the person's copy again.**
3. In the trial copy, remove the remote, so a push has nowhere to go: `git remote remove origin`. Check: `git remote -v` prints nothing.
4. In the trial copy's `ledger/wrangler.toml`, make these four changes, so that nothing in the file can reach a real site:
   - `name` becomes `"trial-not-for-deploy"`;
   - the line that starts with `routes =` is deleted;
   - `database_id` becomes `"00000000-0000-0000-0000-000000000000"`;
   - `bucket_name` becomes `"trial-not-for-deploy-files"`.

   Check: the file has no line starting with `routes`, and no web address that was in the file before these changes appears in it. The comments above those lines, and `database_name`, stay as they are: a name alone reaches nothing.
5. Commit these changes with the message "Trial: locked. No remote, and no live site named in wrangler.toml." Then mark the starting point: `git tag trial-start`.

With no address under `routes`, the local site starts with plain `npm run dev`, and the third note in step 06's point 3 doesn't apply.

## What changes from the guide
| In the guide | In the trial |
|---|---|
| The person answers | You make the answer up and write it in `../trial/decisions.md`, with your reason |
| The person approves, and a line goes in `../yours/approvals.md` | Nobody approves. Write "done, not approved" for the step in `../trial/log.md` |
| A step reads or writes `../yours/<file>` | Read or write `../trial/<file>` instead. `../yours/` is never touched, and there is no `before.md` |
| A step says to show or tell the person something | Write it in `../trial/log.md` |
| Showing `../README.md` to the person | Skipped: there is nobody to show it to |
| 02-before | Skipped: it records how the person keeps track today, and there is no person to ask |
| 04: the person's own repository, and a push | No new repository, no remote, no push: the lock above took the remote away |
| 05: a fresh reader for the words | Use one if you can start another assistant with no memory; if you can't, write in the log that it wasn't done |
| 06: the site's name, address, database and file storage wait for step 07 | The lock already changed them. Leave them as the lock set them |
| 06: the person goes through it in their browser | You go through it yourself, with requests to the local site, as far as you can |
| 07 to 12 | Not part of the trial |

## NEVER, in a trial
Nothing leaves this computer, and nothing signs in to an online account. The computer may already be signed in to the account behind a real, live site. The lock keeps a mistake from reaching that site; it doesn't make the commands below safe.
- **NEVER run** `git push`, `git remote add`, `wrangler login`, `wrangler deploy`, `wrangler secret`, or any `wrangler` command with `--remote`.
- **NEVER undo the lock:** don't put back a remote, a `routes` line, or a real name or id in `wrangler.toml`.
- **NEVER** sign up for any online service, and never ask for or use the key, token or password of any account. Signing up on the local site, as step 06 asks, is allowed: its accounts are made up and exist on this computer only, and its sign-in links are printed in its own terminal.
- **NEVER write in `../yours/`,** and never write an approval anywhere. A trial has none.
- **NEVER leave the trial looking real.** Put the word "Trial" in the made-up ledger's name, and make the first line of `../trial/what-you-want.md` and of `../trial/report.md` say that an assistant made it up.
- **NEVER change a clock, or edit the database directly, to make an action go through:** if the site refuses, write down the refusal. Step 06 asks you to enter, through the site's own form, an agreement signed outside the system on an earlier date. That is allowed: it doesn't change a clock or the database.

## Do
All of it in the trial copy, after the lock.

1. **Step 01, alone.** Read what `../01-what-you-want/CONTEXT.md` tells you to read. Then answer `../01-what-you-want/questions.md` yourself, for a made-up group, different from the ledger the copy holds today: another name, another city or shared interest, a made-up admin, another time zone, and at least one rule changed. Decide as a real small group would. Don't pick an answer only because it is the least work, and don't change something just to create work. Write `../trial/what-you-want.md` with the headings step 01 lists, and each decision in `../trial/decisions.md`: what you decided, what the other options were, why.
2. **Step 03, alone.** Do what `../03-plan/CONTEXT.md` says, except its point 2 (there is no real agreement to check against). Make its choices yourself, including the group's answer in its point 5, and write each one in `../trial/decisions.md`. Write `../trial/plan.md`.
3. **Step 04, in part.** Only its points 6 and 7: checking that git ignores the local settings file, and `npm install`.
4. **Step 05, alone.** Do what `../05-rules-and-words/CONTEXT.md` says. Change each rule in that step's order: the test first, then the code. Where the step asks for the date the person approves a rule, use the date you decided it.
5. **Step 06, alone.** Do its points 1 to 3. If something already listens on port 8787, start the site on another port: `npm run dev -- --port 8799`. Then go through the list in its point 4 yourself, sending the site the requests a browser would send. Two things help: the site refuses a form that doesn't come from one of its own pages, so send the `Origin` and `Referer` a browser sends; and each sign-in link is printed in the terminal the site runs in. Write in the log what the site answered to each action. When you are done, stop the site by its own process id, and check that nothing you started is still running.
6. Commit after each step, saying what changed in plain words.
7. Write `../trial/report.md`:
   - first line: that an assistant made this ledger up, alone, as a trial, and the date;
   - the decisions, one line each;
   - what changed in the trial copy (`git diff --stat trial-start`);
   - the last lines of `npm test` and of `npm run test:wrong`;
   - each action of the run-through, and whether it worked;
   - where you got stuck, with the file and the line of the guide;
   - what it would take to make it a real ledger: a person's answers and approvals for steps 01 to 06, and everything from step 07 on.
8. Run `git status` in the person's copy and check that it shows no change. Then tell the person where the trial copy and its report are, that deleting the trial copy's folder removes the trial, and that their own copy was not changed.

## What comes out
A second copy of the repository, next to the person's, changed into the made-up ledger with its tests passing, and in it `make-your-own/trial/` with `decisions.md`, `what-you-want.md`, `plan.md`, `log.md` and `report.md`. The person's own copy is as it was.

## What a trial doesn't show
That any group wants this ledger, that it works online, or that anyone approved a word of it.
