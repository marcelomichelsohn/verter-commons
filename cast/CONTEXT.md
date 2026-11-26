# cast/: the made-up people and agreements

## What this is
The people and agreements invented to show how the commons works. Nobody here exists. They are typed into the live system by hand, they appear in the video, and after the made-up records are erased from the live system the labelled network on the homepage is drawn from these files.

## Files
| File | Holds |
|---|---|
| people/<first-name>.md ⏳ | one made-up person; the first line says MADE UP |
| agreements/<nn>-<provider>-<client>.md ⏳ | one made-up agreement, field by field as in ../commons/rules/each-agreement-decides.md; the first line says MADE UP |
| tools/generate.py ⏳ | writes the people and agreement files from a seed |
| tools/check.py ⏳ | compares the totals on the live homepage with these files |

> ⏳ = forward-ref (L034): born in use, does not exist yet.

## Changing the cast
- **Working inputs:** the seed in tools/generate.py.
- **Reference:** ../commons/rules/ (an agreement in the cast follows every rule a real one follows).
- **Do NOT load:** ../ledger/src/.
- **The one check:** whoever keeps the ledger running approves the cast list before anyone types it in.

## Never
- A real person's name or business.
- An amount taken from a real agreement.
- A made-up person shown anywhere without the label.
