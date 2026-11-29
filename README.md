# Verter Commons

A commons where a provider records agreements with clients who pay part in money and the rest with a share of their future revenue and with their own goods and services. A marketplace sells those goods and services for money, and a public page shows the network. Nobody owns the commons.

**Where it stands.** It is live at https://vertercommons.org as an alpha test: card payments, contributions and the optional 5% a buyer can add run in Stripe's test mode, so no real money moves. This page is updated as each piece of the site goes live.

**The made-up network.** The people and agreements in `cast/` were loaded into the live site by a script, with invented dates. On November 28, 2026, the homepage's totals matched the cast files (`cast/check-output-2026-11-28.txt`). Since then, the totals also count real records: the agreement of a real client of Marcelo's, and everyone who has signed up.

**What is in the folder.**
- `commons/`: the rules and every word the public reads, as files.
- `ledger/`: the code, the shapes of the records, and the tests.
- `admin/`: the jobs of the admin, the person who keeps a ledger running.
- `style/`: the look.
- `cast/`: the made-up people and agreements that show how it works.

**Working with an AI assistant?** Point it to `CLAUDE.md`.

**License.** Anyone can copy the code under AGPL-3.0 (`LICENSE`) and the words (rules, terms, docs) under CC BY-SA 4.0 (`LICENSE-TEXT`). The copyright those licenses need is held by Marcelo Michelsohn until a foundation exists to hold it. Fonts keep their own licenses.
