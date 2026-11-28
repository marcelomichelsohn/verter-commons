# cast/: the made-up people and agreements

## What this is
The people and agreements invented to show how the commons works. Nobody here exists, except Marcelo, the commons' admin, who appears as one of the providers. A script loads most of them into the live system, and a few are typed in by hand. Their dates are made up too: the agreements are signed in July 2026, so three months of reports and payments can be shown. After they are erased from the live system, the homepage draws the network from these files.

## Files
| File | Holds |
|---|---|
| list.md | the whole cast on one page: who works for whom, the listings, the sales |
| people/<first-name>.md | one made-up person; the first line says MADE UP |
| agreements/<nn>-<provider>-<client>.md | one made-up agreement, field by field as in ../commons/rules/each-agreement-decides.md, and what happened in it; the first line says MADE UP |
| cast.json | everything above as data, for the script that loads it |
| tools/generate.py | writes all of the above from a seed |
| tools/load.js | turns cast.json into the SQL that loads it into an empty ledger; ../ledger/tests/cast/load.test.js checks it first |
| tools/check.py | compares the totals and names on the live homepage with these files, once, right after the load |
| check-output-2026-11-28.txt | what check.py printed when it ran on the live homepage right after the load |

## Changing the cast
- **Working inputs:** the seed in tools/generate.py. Change it there and run it again; never edit the files it writes.
- **Reference:** ../commons/rules/ (an agreement in the cast follows every rule a real one follows).
- **Do NOT load:** ../ledger/src/.
- **The one check:** the admin approves list.md before the cast goes into the live system.

## Never
- A real person's name or business.
- An amount taken from a real agreement.
- A page of the site that shows a made-up person without the line at the top saying that names are made up unless stated differently.
