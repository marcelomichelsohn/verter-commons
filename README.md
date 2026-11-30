# Verter Commons

Demo video: https://youtu.be/MzWoiZ4rXf4

A commons where a provider records agreements with clients who pay part in money and the rest with a share of their future revenue and with their own goods and services. A marketplace sells those goods and services for money, and a public page shows the network. Nobody owns the commons.

**Where it stands.** It is live at https://vertercommons.org as an alpha test: card payments, contributions and the optional 5% a buyer can add run in Stripe's test mode, so no real money moves.

**The first real agreement.** Marcelo built this ledger and is one of its providers. Paty is a client of his, and their agreement is in the live ledger. She gave permission to describe it here: R$ 15,000 of work, with R$ 500 paid in money in five monthly installments. The other R$ 14,500, with 33.33% added, is paid in 40 massage sessions and in 20% of her revenue above R$ 3,250 a month. On November 29, 2026, on a recorded call, she created her account, signed the agreement and then a second version, which added the part paid in money, with Marcelo guiding her. Before the site, by her own account, figuring out what she had paid and what was left took her at least an hour, four times a month. Now she and Marcelo open the same page (the transcript, at 31:45). The transcript, and a file on how the call compared with what was expected, are in `hand-in/walks/walk-01-receiver/`.

**Built for a course's judges, not yet for real clients.** This build was made for the Lyceum's Demo Day. It holds made-up people and some real records, and it doesn't yet protect people's data the way a ledger open to everyone has to (see `hand-in/data-protection.md`). Every page still tells people not to use the site with real clients. The real agreement described above is there because both people in it chose to test with it.

**The evidence.** [`hand-in/CLAIMS.md`](hand-in/CLAIMS.md) lists what this page and the site claim, each with the command or the page that would prove it false. [`hand-in/walks/`](hand-in/walks/) holds the transcripts and notes from what was recorded when people other than Marcelo used the live site: a client he guided, and Leo, his son, who signed up as a provider and wrote an agreement on his own, with Marcelo as his client. Two clips, about a minute each: [the client signing the second version of her agreement](https://drive.google.com/file/d/1z-Fv42d2CmGzEyVtc6CS9DjSGTDPvRjX/view) and [Leo writing an agreement in the form](https://drive.google.com/file/d/1Qho1-NGG-PqRZlQUuX7022A2MqznEbrb/view). [`hand-in/how-it-was-built/`](hand-in/how-it-was-built/) tells how it was specified, designed and built.

**Check it in two minutes.** With Node 26 or later: `cd ledger && npm install && npm test && npm run test:wrong`. On November 29, 2026, in a fresh clone, the last two commands ended with `Tests 584 passed (584)` and `Every wrong case failed because its guard caught it (20 cases).`

**Make your own.** Verter Commons is meant to be many small ledgers. [`make-your-own/`](make-your-own/) is a guide an AI assistant follows with you, one step at a time, and [`admin/set-up/`](admin/set-up/) is the quick way to run a copy on your own computer. On November 29, 2026, nobody outside the project had tried either one.

**What is in the folder.**
- `commons/`: the rules and every word the public reads, as files.
- `ledger/`: the code, the shapes of the records, and the tests.
- `admin/`: the jobs of the admin, the person who keeps a ledger running.
- `style/`: the look.
- `cast/`: the made-up people and agreements that show how it works.
- `make-your-own/`: the guide to starting a ledger of your own.
- `hand-in/`: what this build shows the judges. Nothing in it is needed to run a ledger.

`CLAUDE.md` only routes. Each folder above except `hand-in/` has its own `CONTEXT.md`, so an assistant can walk the folder step by step.

**Working with an AI assistant?** Point it to `CLAUDE.md`.

## How it works, on one page

| Step | Who does it | What goes in | What the system does | What comes out |
|---|---|---|---|---|
| Agree | the provider and the client, between themselves | nothing yet | nothing: the price and how it is paid are theirs to decide | the terms |
| Write and sign | the provider writes; the client reads and signs | the price, the part paid in money, what is left with a percentage added, and how that is paid: units of the client's goods and services, a share of revenue, or both | recalculates every amount and refuses what doesn't add up or crosses a hard line (`commons/rules/hard-lines.md`); keeps every version and shows what changed | an agreement in force once both have signed; both see the same record |
| Report each month | whoever the agreement names | one figure: the month's revenue | works out the share above the agreed monthly amount | what is owed for that month |
| Record what is paid | either of the two | a payment made outside the system, or a unit used or given away | records it and who entered it; a correction keeps the line it replaces | what has been paid and what is left, in money, in units and in revenue share |
| Sell | the provider lists units; a buyer pays by card, in test mode | a listing: how many, the price, a picture | holds the units while someone pays; writes a confirmed payment into the agreement once, however often it is confirmed | a voucher for the buyer; the client who made the good or service delivers it |
| After a sale | the buyer and the seller | a few words about each other | accepts one impression from each and one reply to it; when the admin removes one, the page says so | impressions, without ratings |
| Show the network | nobody | nothing | adds up totals across agreements | the public page: first names, roles, connections and totals, never an amount from one agreement |
| Look inside | the admin | the choice to open an agreement they are not part of | records who and when before showing anything | an opening: the record that the admin looked inside |

**What only a person decides.** The price and the terms. Signing. Whether an impression is abusive. Whether to open someone else's agreement. Every dispute: the system never steps into one.

**Where each thing lives.** The rules and the words are files in `commons/`. The records live only in the ledger's database, never in this folder. The checks are tests in `ledger/tests/`: each item in `commons/rules/never-happens.md` has a test, and each of those tests comes with a deliberately wrong case that must fail.

## The made-up network

The people and agreements in `cast/` were loaded into the live site by a script, with invented dates. On November 28, 2026, the homepage's totals matched the cast files (`cast/check-output-2026-11-28.txt`). Since then, the totals also count real records: the agreement of a real client of Marcelo's, and everyone who has signed up.

## License

Anyone can copy the code under AGPL-3.0 (`LICENSE`) and the words (rules, terms, docs) under CC BY-SA 4.0 (`LICENSE-TEXT`). The copyright those licenses need is held by Marcelo Michelsohn until a foundation exists to hold it. Fonts keep their own licenses.
