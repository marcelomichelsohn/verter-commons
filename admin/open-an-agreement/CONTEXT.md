# admin/open-an-agreement/: look inside an agreement you are not part of

## What this is
Opening an agreement from your admin page. Before it shows you anything, the system writes an opening: who looked, and when. That record can't be changed or deleted.

## Load
- `commons/rules/never-happens.md`, rule 1 and the limit under it.
- `ledger/src/routes/admin.js`, only if the page doesn't do what the steps say.

## Do NOT load
- The agreement's records from the database (versions, entries, reports): the two people would never know you read them. The admin's page is the only way in that leaves a record.
- `cast/`.

## Steps
1. Sign in with the admin's email (`ADMIN_EMAIL`). Anyone else gets the not-found page at `/admin`.
2. Go to `/admin`. For each agreement the list shows the two first names, whether it is in force and the day it was signed, and nothing else.
3. Decide whether you need to look.
4. Press "Open agreement" on that agreement's row. Each press writes a new opening, and so does a reload that sends the form again. If the opening can't be written, nothing is shown.
5. You see everything in the agreement, read-only: no form, no button, and never the original of an agreement signed outside the system. The top of the page says when the opening was recorded.
6. If you are one of the two people in the agreement, its row takes you to your own page instead, and nothing is recorded.
7. The two people aren't shown the opening on any page; the email that would tell them is planned, not built. To tell them now, write to them yourself.

## What only you decide
Whether to look. Nothing asks for a reason and nothing stops you: the record is the only safeguard.

## The one check
Back on `/admin`, "Openings recorded" has a new row at the top: the two first names, your name, the date and time. The same list holds visits to the look-inside view, which opens only agreements between two made-up people. Someone who isn't signed in shows up there as "a visitor to the look-inside view".
