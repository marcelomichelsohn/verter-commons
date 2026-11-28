# admin/: the admin's jobs

## What this is
The jobs of the admin, the person who keeps a ledger running, written so someone who didn't build it can do them with Claude Code. Marcelo is the admin of the first ledger and uses these same files.

| Task | Go to | What only you decide |
|---|---|---|
| Run your own ledger, from a fresh clone | set-up/ ⏳ | you type every key and password yourself |
| Open (look inside) an agreement you're not part of | open-an-agreement/ ⏳ | you decide to look; the system records who and when before showing anything, and lists it on your page (the two people aren't shown it: an email to them is planned, not built) |
| Remove an abusive impression | remove-an-impression/ ⏳ | you judge it abusive; the removal shows ("removed by the admin on <date>") |
| Publish what running it costs | publish-costs/ ⏳ | you check the numbers against the bills |
| Change a rule | change-a-rule/ ⏳ | per commons/rules/defaults.md and commons/rules/not-decided.md |
| Undo a bad deploy · restore the data · a payment that doesn't show | runbooks/ ⏳ | each runbook says where to stop |

> ⏳ = not written yet: it is created when the work first needs it.

Each task folder has one CONTEXT.md: what to load, what not to load, the steps, the one check. Each runbook that touches the database names the tables and columns it reads; none of those columns holds an agreement's details.

## Do NOT
- Read an agreement's details (its versions, entries, reports) outside the system's admin page: the two people would never know you read it.
- Settle a dispute between two people: the system never steps in (commons/rules/never-happens.md).

## Known limit: the homepage shows an error page
The homepage won't load if any word on it matches a last name stored in the ledger. It refuses on purpose: it can't tell whether that word is someone's last name going public (commons/rules/never-happens.md, rule 2). It happens when one person's last name is the same as another person's first name, for example a first name "Marcelo" and someone else's last name "Marcelo". The other pages keep working.

What to do: find the two people. If one of them typed a name in the wrong field, ask them to fix it, or fix that record yourself after telling them. If both names are right, the homepage stays down until the check is changed in the code: that is the limit, and the change is not built. First seen on 27 November 2026, with two of the admin's own test accounts.
