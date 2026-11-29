# 07-online/: the site at the person's own address

## Why this step is here
Accounts, keys and addresses fail in ways a computer at home never shows. The first ledger went online as soon as accounts and agreements worked, before the marketplace and before its look, so every later step was checked on the real site.

## Read
- **This time:** `../yours/plan.md`, the part on `ledger/wrangler.toml`.
- **Every time:** `../../ledger/CONTEXT.md`, the parts "Commands" and "Secrets"; `../../ledger/wrangler.toml`; `../../ledger/package.json`.
- **Do NOT load:** `../../cast/`, `../../style/`.

## Do
Run every command below in `ledger/`.

1. **The accounts, opened by the person in their browser:** Cloudflare (the site, the database, the file storage), Resend (the emails), and a domain name. The first ledger made an email address of its own for these accounts, so none of them hangs on one person's private address; offer the person the same.
2. **Sign the computer in to Cloudflare:** `npx wrangler login`. The person signs in in the browser window it opens.
3. **Create a database (D1) and a file storage bucket (R2)** in the person's Cloudflare account. The commands the first ledger used for this were not kept: read Cloudflare's current instructions for both, and don't guess.
4. **Write the names in `wrangler.toml`,** each as its own comment explains: `name`, the address under `routes`, `database_name` and `database_id`, `bucket_name`, and the region under `[placement]` (near the database, or the block taken out). In `package.json`, the script `migrate:local` names the database too: change it to match. An id in this file is not a key. Never put a key there.
5. **The settings the site needs,** by name, are listed under "Secrets" in `ledger/CONTEXT.md`: the Resend key, the address emails come from, the admin's email. The person sets each one as a secret of the site, typing the value in their own terminal. This is the command the first ledger used for its Stripe keys (step 08), with the setting's name at the end:

       WRANGLER_SEND_METRICS=false npx wrangler secret put <NAME>

   Then `npx wrangler secret list` shows the names, never the values: check that each name is there. Resend sends only from a domain the person has verified with it.
6. **Build the database's tables:**

       WRANGLER_SEND_METRICS=false npx wrangler d1 migrations apply <database name> --remote

7. **Put the site online, only when the person says so:**

       WRANGLER_SEND_METRICS=false npx wrangler deploy

8. Open the address. Every page carries the alpha warning's first line at the top. The switch that prints sign-in links in the terminal belongs to the person's computer only; the system refuses it on any other host.
9. Commit `wrangler.toml` and `package.json`.

From this step on, the admin's jobs are in `../../admin/CONTEXT.md`. Some of them are marked there as not written yet.

## Comes out
The site at the person's address, on an empty database.

## The person approves
On the live site: they sign up as a provider with the link that arrives by email, write a test agreement with a second email address of their own, and sign it from the other side. Then, signed in with the admin's email, they open that agreement and see the opening listed on the admin's page.
