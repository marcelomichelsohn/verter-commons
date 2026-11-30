# What this build claims, and how to prove each claim false

Written on November 29, 2026. Each row is a claim made in `README.md` or on the site, or is marked **Not claimed**. Next to it is the command or the page that would prove it false, and what that proof doesn't cover. Run the commands in `ledger/` after `npm install`.

## The system

| Claim | What would prove it false | What this doesn't prove |
|---|---|---|
| The site is live at https://vertercommons.org. | Open it signed out. | That it stays up. It is an alpha test. |
| No real money moves. Card payments, contributions and the optional 5% a buyer can add run in Stripe's test mode, and a live key is refused. | `npx vitest run tests/never/05-no-real-money.test.js` fails; `npm run test:wrong` lets its live-key case pass; or a real card is charged on the site. | That the keys saved with the hosting company are test keys: only the admin sees them. The code refuses a live one when it starts. |
| Each item of `commons/rules/never-happens.md` has a test, and each of those tests comes with a second case that breaks the rule on purpose and must fail. | `npm test` shows a failure, or `npm run test:wrong` ends with a wrong case that passed. | That the list of items is complete. The rules the system doesn't check are in `commons/rules/text-only.md`. |
| Someone outside an agreement gets the not-found page at every address that carries that agreement's number. | `npx vitest run tests/agreements/outsiders.test.js` fails. | A recording of a person trying it on the live site. On November 29, 2026, there was none. |
| When the admin opens an agreement they are not part of, the system records who and when before it shows anything. | `npx vitest run tests/admin/admin.test.js tests/never/01-openings.test.js` fails. | That the two people find out. They aren't told yet. And whoever maintains the system can read the stored data directly, and the system doesn't record it (`hand-in/data-protection.md`). |
| The public homepage shows first names, roles, connections and totals, never a last name or an amount from one agreement. | `npx vitest run tests/never/02-public-page.test.js` fails, or the homepage shows one. | That an amount can't be worked out when a total is made up of only a few agreements. It can. |
| No agreement changes without both people signing, and each new version shows what changed. | `npx vitest run tests/never/04-both-sign.test.js tests/agreements/versions.test.js` fails. | — |
| Nobody uses the site before accepting the terms as they read now. | `npx vitest run tests/never/07-terms-first.test.js tests/accounts/terms-walk.test.js` fails. | — |
| A fresh copy of this folder runs its tests. | Clone the repository into a new folder, run `npm install` and `npm test` in `ledger/`, and see a failure. | That it runs online: that takes accounts and keys of your own (`make-your-own/`). |
| On November 28, 2026, the homepage's totals and names matched the made-up cast. | `cast/check-output-2026-11-28.txt` doesn't end in `MATCH`. | That they still match. They don't, and that is expected: the totals now also count real records, so running `python3 cast/tools/check.py` prints differences. |

## The people

| Claim | What would prove it false | What this doesn't prove |
|---|---|---|
| A real client used the live site for her real agreement: on November 29, 2026 she created her account, opened her agreement with Marcelo and signed both of its versions, and bought from a made-up listing with a test card. | The transcript in `hand-in/walks/walk-01-receiver/` doesn't show it; or the recording of the call, which Marcelo keeps outside this folder, doesn't match the transcript. | That she can do it alone. Marcelo guided every step, so by the protocol written before the call (`hand-in/walks/README.md`) each task counts as done with help. `hand-in/walks/walk-01-receiver/what-changed.md` goes through it step by step. |
| **Before and after, for that client, Paty.** Part of her agreement is paid in massage sessions and part in a share of her revenue. Before (as she told it on November 28, 2026, in a conversation that isn't in this folder): to check what was agreed she looked for a PDF, about 10 minutes each time, and sometimes gave up; to know what she had paid and still owed she went through WhatsApp and her bank account, at least an hour, four times a month, and for sessions it was "almost impossible". After (November 29, 2026): the agreement and a page with what has been paid and what is left, in money, in sessions and in revenue share, are in her account, and Marcelo sees the same page. | The transcript shows she never opened those pages; or a figure on them doesn't match the agreement. | The time it takes her alone: not measured. How she feels about it now: she wasn't asked. And the page didn't hold everything that day: the R$ 100 she paid on November 13 had no record, because the form had no place for the monthly fee. |
| A provider other than Marcelo signed up on the live site, invited a client and wrote an agreement that both signed, on November 29, 2026. He is Leo, Marcelo's son. | The excerpts in `hand-in/walks/walk-02-provider/transcript.md` don't show it; or the recording, which Marcelo keeps outside this folder, doesn't match them. | That a stranger can: Leo is Marcelo's son, and Marcelo was the client on the other side, answering by message about their agreement. Leo bought nothing in the marketplace, and what was expected wasn't written before this walk. `hand-in/walks/walk-02-provider/what-changed.md` has the rest. |
| One person has one account. | **Not claimed.** An account is an email address. In the second walk, Marcelo was invited at another address and the site made him a second account. Nothing merges the two. | — |
| Someone outside the project has followed `make-your-own/` or `admin/set-up/`. | **Not claimed.** On November 29, 2026, no person had. An AI assistant ran the guide's trial once that day, with nobody answering it, on Marcelo's computer, and got a made-up ledger running there; the record of that run isn't in this folder. | — |

## This folder and the live site

| Claim | What would prove it false | What this doesn't prove |
|---|---|---|
| The fixes committed here on November 29, 2026 were not on the live site that day. `git log --since='2026-11-29 00:00' -- ledger/` lists them. | A fix on that list was already live that day. | Whether they are live when you read this. |
| The order of the work is the order of the commits. Each `expected.md` in `hand-in/walks/` was committed before its walk. | `git log --format='%h %ad %s' --date=iso -- hand-in/walks/` shows another order. | The dates of commits are set by the builder's computer. |
