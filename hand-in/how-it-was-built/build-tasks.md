# The build tasks: what was built, in what order, and who checked it

The build tasks live in a task file in the private workspace. Each task says what it reads, what it must not read, what it produces, and the one check Marcelo makes before the next task starts. Approving one task never approves the next. This is a public rewrite of the task file's final version, with what happened at each task, from the project's status file and the task file's own notes.

The design was approved on November 25, 2026, and the private workspace set up the same day. The order: build tasks B0 to B7, the walks (W), B8; then the video, the hand-in form and, if it takes place, the live presentation. The deadline for the hand-in is Monday, November 30, 2026, at 01:59 Brasília time (Sunday, November 29, 2026, at 11:59 PM Eastern).

## B0: the repo is born

- **Produced:** the product repo: entry file, naming rules, a map per workspace, the licenses, a short README; a private remote on GitHub.
- **Check:** the private project's git confirms it ignores the product repo; then Marcelo gives the go-ahead to create the private remote.
- **What happened:** done on November 25, 2026.

## B1: the rules and the public words

- **Produced:** `commons/`: the rules, each dated by when it came into force; the terms of service; the alpha warning; the homepage's words; the cost lines; how the commons speaks. Every example drawn from a real agreement was replaced by a made-up one.
- **Check:** Marcelo reads "what never happens" and the terms of service, after an agent with no memory of the work has read them cold, and approves them.
- **What happened:** written on November 25, 2026. Marcelo approved both files on November 26, 2026.

## B2: the record shapes, the money and the tests

- **Produced:** the database's record shapes; the arithmetic of the revenue share, units and totals; a test for each item of "what never happens", each with a deliberately wrong case that must fail and a clean case that must pass; two tests for the look-inside view.
- **Check:** Marcelo runs the tests and sees them pass, then runs the wrong cases and sees each one fail.
- **What happened:** done on November 25, 2026.

## B3: accounts, agreements, results, admin, download

- **Produced:** sign-in by an email link; invitations; roles; the terms and the alpha warning before anything else; agreements written, signed and changed, with what changed shown; financial reports and the share owed; the admin's look inside an agreement, recorded before anything is shown; each person's download of their own agreements.
- **Check:** one check, on the live site. Marcelo signs up as a provider, writes a test agreement with a second email address of his, signs it from the other side, and opens it as admin, which the system records.
- **What happened:** built on November 25 and 26, 2026, first on his computer, then live at vertercommons.org. Marcelo opened the Cloudflare and Resend accounts himself and typed every key. He completed the check on November 26, 2026.

## B4: the marketplace

- **Produced:** listings from an agreement's units, with the client's picture or a free one; card payment in Stripe's test mode; the optional 5% a buyer can add for the commons; messages; delivery; impressions and their removal; contributions and the suggested 2%; the providers page.
- **Check:** on the live site, Marcelo goes through each person's path: the seller lists, the client adds a picture, the buyer pays with a Stripe test card, the client delivers, both write impressions, the admin removes one, and the site refuses what it must.
- **What happened:** on November 26, 2026, before any marketplace code, Marcelo approved rewriting the task around the path of each person: seller, buyer, client who delivers, admin. The same day, on advice he received, he decided to take crypto payment out. It was removed from the rules, the terms, the alpha warning, the code and the database that night, and added to the list of ways to pay that are not decided (`commons/rules/not-decided.md`). Card payments in Stripe's test mode remain. Built on November 26 and 27, 2026. Marcelo completed the check on November 27, 2026.

## B5: the homepage, the network and the look

- **Produced:** every page on the chosen design; the homepage with the network drawn from the data, the totals, the cost and contributions at the top of every page, and the button to look inside as a made-up person; the read-only look-inside view.
- **Check:** Marcelo opens the homepage on his phone and on a computer and approves the rendered page, after a design critique.
- **What happened:** built on November 27 and 28, 2026. The homepage became a short landing page, with a Documentation page for the rest. Names stopped carrying a "made up" label, and every page now says at the top that names are made up unless stated differently. Marcelo completed the check on November 28, 2026.

## B6: the cast list

- **Produced:** the made-up people and agreements, written by `cast/tools/generate.py` from an earlier demo and adapted to today's rules; the list Marcelo reads is `cast/list.md`. No real person, and no figure from a real agreement.
- **Check:** Marcelo approves the list.
- **What happened:** on November 28, 2026, Marcelo decided the cast would be loaded by a script, with invented dates, instead of typed in by hand; he types a few on camera, for the video. Every made-up agreement follows today's rules. He approved the list the same day.

## B7: the cast loaded, and the real agreement

- **Produced:** a new, empty database for the site; the cast loaded into it by a script; the cast check, run once; the real agreement entered and signed.
- **Check:** Marcelo reads the cast check's output (every agreement found, totals equal). On the call with the receiver, the page matches the prepared sheet after each step.
- **What happened, November 28, 2026: the test records were left behind.** Until then, the live database held the test records of Marcelo's checks of B3, B4 and B5. On November 28, 2026, as planned on November 25, the site moved to a new, empty database before the cast was loaded. Marcelo asked that the judges be told plainly that tests were run on the live database before, and that the site then started again from an empty one. His words speak of erasing the tests. What was done was the move to a new database: the old one was not erased, the site no longer uses it, nothing has deleted it, and Marcelo keeps a copy outside the repo. His words, translated from Portuguese: "I didn't mean that I disagree with erasing the database. I said I think it's important to make explicit the tests that were done before, and that we decided to erase the tests so the database would start from zero." Reverting the commit that moved the site points it back to the old one.
- **The history.** An earlier version of one tool named the real client in a comment. The line was taken out in the next commit, and the history was kept as the build trail.
- **The cast check.** The script loaded the cast, and `cast/tools/check.py` compared the live homepage with the cast files once, before the real agreement was entered: every total and every name matched. Its output is `cast/check-output-2026-11-28.txt`.
- **What happened, November 29, 2026: the real agreement.** The agreement of a real client of Marcelo's, signed before the system existed, was entered on a recorded call. She created her account on the call, he filled in the form with her, and both signed two versions. What the site holds differs from the plan of the day before:
  - The form had a defect: it never showed the monthly fee lines. It shows them only for an agreement signed outside the system before a certain date, and it decided that when the page loaded, before any date was typed. So the agreement on the site has no fee, and a fee payment made earlier could not be recorded. Marcelo chose not to make another version for it. The defect was fixed in the repo the same day; the fix is not on the live site.
  - Some terms differ from the plan, by Marcelo's choice or oversight on the call. `hand-in/walks/walk-01-receiver/what-changed.md` lists how.
  - Marcelo accepted these differences on November 29, 2026.

## W: the walks

- **Produced:** the walk protocol (`hand-in/walks/README.md`) and, before each walk, a committed file saying what should happen; then a transcript, an English version when the walk is in another language, and a list of what the walk changed.
- **Check:** Marcelo reads what the walk changed and approves each change before it lands.
- **What happened:** the protocol and the receiver's `expected.md` were committed on November 28, 2026, before any walk. The receiver's call, on November 29, 2026, was a conversation in which the two filled in the agreement together, with Marcelo guiding, not a walk on her own. Two steps of `expected.md` were not done: saying in her own words what the page shows, and the refusal, which is trying to open an agreement she isn't part of. `hand-in/walks/walk-01-receiver/what-changed.md`, next to the transcript, says how the call counts: as a real client's first, guided use of the live site, not as a walk on her own. The second walk took place the same afternoon. Leo, Marcelo's son, signed up as a provider and wrote an agreement on his own, while Marcelo, as his client, answered his questions about it by message. It started without its `expected.md`, and Leo bought nothing in the marketplace: `hand-in/walks/walk-02-provider/what-changed.md`.

## B8: the folder made ready, and made public

- **Produced:** `admin/`'s tasks and runbooks; the README's final form; the note on data protection; a file of every claim with what would prove it false; this folder; two audits by agents that didn't build it, one for sensitive information across the whole git history, one against the Lyceum's questions; a fresh clone with the tests run there.
- **Check:** Marcelo reads the list of the Lyceum's questions, each linked to the file that answers it, and gives the go-ahead to make the repo public.
- **What happened:** done on November 29, 2026, except making the repo public. `admin/`'s task folders and runbooks, the README, the note on data protection, the claims file and this folder were written, and each was read by an agent with no memory of the work before Marcelo saw it. Two agents that hadn't built anything then audited the result. One read every commit and every new file for sensitive information. The other took the Lyceum's questions one by one and looked for the file that answers each. A fresh clone, made from the local repo, built its local database, served the site on that computer and passed the tests and the wrong cases. This task was done by the assistant working alone while Marcelo recorded the video; he approves or rejects it as a whole, decides what to do with what the audits found, and gives the go-ahead that makes the repo public.

On November 29, 2026, `make-your-own/` was also added: a guide an AI assistant follows with someone who wants to start a ledger of their own. It is not one of the build tasks.

## Not done when these files were written, on November 29, 2026

- **Making the repo public.** It waits for Marcelo's go-ahead.
- **The video.** A first script exists, written alongside the build since November 27, 2026. The video is not finished.
- **The hand-in form**, due on Sunday, November 29, 2026, at 11:59 PM Eastern, has not been sent.
- **The live presentation** is optional and not judged. Marcelo asks for a time in the hand-in form.
