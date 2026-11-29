# Runbook: undo a bad deploy

## When to use it
A deploy broke the live site: pages fail, or something that worked before doesn't. Rolling back puts an earlier version of the Worker live again. The words and rules in `commons/` are built into each version, so they go back too.

## Where to stop and decide
- **Did the bad deploy come with a database change?** If a new file in `ledger/schema/` was applied to the live database, a rollback brings back the old code but leaves the database changed, and the old code may fail on it. Stop, and choose: fix the new code and deploy again, or restore the database to before the change (`restore.md`) before you roll back.
- **Which version to go back to.** The last one that worked, not simply the one before.

## Steps
Run in `ledger/`, on a computer signed in to the ledger's Cloudflare account. None of these commands was run when this was written; what was checked is that the installed wrangler (4.168.0) lists them with these options in its `--help`.

1. See the recent deployments, newest first, each with its version id:

       WRANGLER_SEND_METRICS=false npx wrangler deployments list

   (`--help`: "Displays the 10 most recent deployments of your Worker".)
2. Pick the version id of the last one that worked.
3. Roll back to it:

       WRANGLER_SEND_METRICS=false npx wrangler rollback <version-id> --message "<why>"

   Always give the version id: without one, `--help` doesn't say which version it goes back to.
4. Before the next deploy, fix the code in the repository, or revert the bad commit (`git revert <commit>`). Otherwise the next `wrangler deploy` puts the bad version back.

## The check
`deployments list` shows a new deployment on top, with the version id you picked, and the page that was broken works again on the live site.

## The database
This runbook reads nothing from the database and changes nothing in it.
