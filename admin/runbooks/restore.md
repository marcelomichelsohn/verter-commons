# Runbook: restore the database

## When to use it
Much of the live database is wrong: a database change went wrong, or many records were changed by mistake. Not for one wrong record: the two people in that agreement fix a payment or a report themselves, with a correction that leaves the original line in place.

Cloudflare's own restore for this database (Time Travel) puts the **whole database** back to one moment. Everything written after it is gone, for everyone.

## Where to stop and decide
- **What will be lost.** Step 2 counts most of it. It leaves out entries, reports and new versions written after that moment, because those are an agreement's details, which you don't read. They are lost too.
- **Openings too.** Nothing inside the database can change or delete an opening, but a restore goes back to before it was written. First copy the "Openings recorded" section of your admin page for the time after that moment.
- **Payments stay in Stripe,** even when the sale or contribution is gone from the database.
- **Files stay as they are:** the file storage (R2) is not part of this restore.

Restoring is your decision. Telling the people is your job: no page or email does it.

## Steps
In `ledger/`, signed in to the ledger's Cloudflare account. Moments are in UTC, as stored. None of steps 2 to 4 was run on the live database when this was written. Step 2's query ran on 2026-11-29 on an empty local copy (`--local`) and returned zeros. Steps 3 and 4 are as the installed wrangler (4.168.0) shows them in `--help`, which says both act on the live database.

1. Pick the moment: the last time you know the data was right, no more than 30 days ago. That is the limit wrangler's `--help` gives; Cloudflare's documentation, as it read on 2026-11-25, gives 7 days on the free plan, so check which plan the ledger is on.
2. Count what would be lost, replacing each `'T'` in the command with the moment, in the same quotes, like `'2026-11-28T14:00:00.000Z'`:

       WRANGLER_SEND_METRICS=false npx wrangler d1 execute DB --remote --command "SELECT (SELECT COUNT(*) FROM opening WHERE opened_at > 'T') AS openings, (SELECT COUNT(*) FROM person WHERE created_at > 'T') AS accounts, (SELECT COUNT(*) FROM agreement WHERE created_at > 'T') AS agreements, (SELECT COUNT(*) FROM sale WHERE sold_at > 'T') AS sales, (SELECT COUNT(*) FROM contribution WHERE made_at > 'T') AS contributions, (SELECT COUNT(*) FROM impression WHERE created_at > 'T') AS impressions"

   Stop here and decide.
3. Copy the "Openings recorded" section of your admin page for the time after the moment, and keep it. Then run this and save the bookmark it prints: `WRANGLER_SEND_METRICS=false npx wrangler d1 time-travel info DB`. The bookmark marks where the database stands now, and step 4 needs it to undo the restore.
4. Restore: `WRANGLER_SEND_METRICS=false npx wrangler d1 time-travel restore DB --timestamp <the moment>`. To undo it, run the same with `--bookmark <step 3's bookmark>` in place of `--timestamp <the moment>`.

**NEVER export the database to your computer**, with `wrangler d1 export` or any other way: the file would hold every agreement's details.

## The check
The site loads, your admin page lists the agreements you expect at that moment, and running step 2 again returns zeros.

## The database
Step 2 counts rows by these columns only: `opening.opened_at`, `person.created_at`, `agreement.created_at`, `sale.sold_at`, `contribution.made_at`, `impression.created_at`.
