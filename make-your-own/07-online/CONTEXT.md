# 07-online/: the site at the person's own address

## Why this step is here
Accounts, keys and addresses fail in ways a computer at home never shows. The first ledger went online as soon as accounts and agreements worked, before the marketplace worked and before the site had a design of its own, so every later step was checked on the real site.

## Read
- **The person's:** `../yours/plan.md`, the part on `ledger/wrangler.toml`.
- **The repository's:** `../../ledger/CONTEXT.md`, the sections "Commands" and "Secrets"; `../../ledger/wrangler.toml`; `../../ledger/package.json`.
- **Do NOT load:** `../../cast/`, `../../style/`.

## Do
Run every command below in `ledger/`.

1. **The accounts, opened by the person in their browser:** Cloudflare (the site, the database, the file storage), Resend (the emails), and a domain name. The first ledger's builder made an email address just for these accounts, so none of them depends on one person's private address; suggest the person do the same.
2. **Sign the computer in to Cloudflare:** `WRANGLER_SEND_METRICS=false npx wrangler login`. The person signs in in the browser window it opens.
3. **Create a database (D1) and a file storage bucket (R2)** in the person's Cloudflare account. The commands used for the first ledger were not kept: read Cloudflare's current instructions for both, and don't guess.
4. **Write the names in `wrangler.toml`:** `name` (the site's name at Cloudflare), the address under `routes`, `database_name` and `database_id`, `bucket_name`, and the region under `[placement]` (set it near the database, or remove the block). The first ledger's domain is registered at Cloudflare; for a domain kept somewhere else, read Cloudflare's current instructions for custom domains. In `package.json`, the script `migrate:local` names the database too: change it to match. An id in `wrangler.toml` is not a key. **NEVER put a key in either file.**
5. **The settings the site needs** are listed by name under "Secrets" in `ledger/CONTEXT.md`: the Resend key, the address emails come from, the admin's email. The person sets each one as a secret of the site, typing the value in their own terminal. The command takes the setting's name at the end:

       WRANGLER_SEND_METRICS=false npx wrangler secret put <NAME>

   Then `WRANGLER_SEND_METRICS=false npx wrangler secret list` shows the names, never the values: check that each name is there. Resend sends only from a domain the person has verified with it.
6. **Build the database's tables:**

       WRANGLER_SEND_METRICS=false npx wrangler d1 migrations apply <database name> --remote

7. **Put the site online, only when the person says so:**

       WRANGLER_SEND_METRICS=false npx wrangler deploy

8. Open the address and check that every page shows the alpha warning's first line at the top. The setting that prints sign-in links in the terminal (`LOCAL_PRINT_SIGNIN_LINK`, in `.dev.vars`) belongs to the person's computer only; the system refuses it on any other host.
9. Commit `wrangler.toml` and `package.json`.

From this step on, the admin's jobs are in `../../admin/CONTEXT.md`. Some of them are marked there as not written yet.

## What comes out
The site at the person's address, on an empty database.

## The person approves
On the live site: they sign up as a provider with the link that arrives by email, write a test agreement with a client at a second email address of their own, and sign it from the other side. Then, signed in with the admin's email, they open that agreement and see that visit listed on the admin's page as an opening: the record that someone outside an agreement looked inside it.
