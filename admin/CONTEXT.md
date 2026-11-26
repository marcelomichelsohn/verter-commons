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
