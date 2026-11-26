# admin/: what whoever keeps a ledger running does

## What this is
The jobs of the person who keeps a ledger running, written so someone who didn't build it can do them with Claude Code. Marcelo is the admin of the first ledger and uses these same files.

| Task | Go to | The human gate |
|---|---|---|
| Run your own ledger, from a fresh clone | set-up/ | you type every key and password yourself |
| Open an agreement you're not part of | open-an-agreement/ | you decide to open; the system records it first and shows the two people |
| Remove an abusive impression | remove-an-impression/ | you judge it abusive; the removal shows ("removed by the admin on <date>") |
| Publish what running it costs | publish-costs/ | you check the numbers against the bills |
| Change a rule | change-a-rule/ | per commons/rules/defaults.md and commons/rules/not-decided.md |
| Undo a bad deploy · restore the data · a payment that doesn't show | runbooks/ | each runbook names its stop |

Each task folder has one CONTEXT.md: what to load, what not to load, the steps, the one check. Each runbook that touches the database names the tables and columns it reads; none of them is an agreement's details.

## Do NOT
- Read an agreement's details (its versions, entries, reports) outside the system's admin page: the two people would never see it.
- Settle a dispute between two people: the system never steps in (commons/rules/never-happens.md).
