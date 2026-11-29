# admin/set-up/: run your own ledger, from a fresh clone

## What this is
Getting a ledger running from a copy of this repository. To make a ledger of your own and put it online, follow the guided path in `make-your-own/`. To only see it run on your own computer, the steps below are enough.

## Load
- `make-your-own/README.md`, then `make-your-own/CONTEXT.md`, for the full path.
- `ledger/CONTEXT.md`, the sections "Commands" and "Secrets"; `ledger/.dev.vars.example`.

## Do NOT load
- `cast/`, `hand-in/`, `style/`.

## Steps
On your own computer, in `ledger/`.

1. `node --version` must say 26 or later.
2. `npm install`
3. `cp .dev.vars.example .dev.vars`, then set `ADMIN_EMAIL` in `.dev.vars` to a made-up address, like admin@example.test.
4. Build the local database: `npm run migrate:local`. Every file in `schema/` is applied.
5. Start it: `npm run dev`. The site runs at http://localhost:8787.

   Steps 1 to 5 were run on 2026-11-29 in a fresh clone, with the address in `.dev.vars` left as the example file has it: the database was built, and the homepage, the sign-up page and the Docs page loaded.
6. Sign up at http://localhost:8787/sign-up with the `ADMIN_EMAIL` address. The sign-in link is printed in the terminal, and that account gets the admin flag. Not done in that clone.
7. `npm test` (every test passes) and `npm run test:wrong` (every deliberately wrong case fails). Both were run in that clone on 2026-11-29, both as expected.

To put a ledger online: `make-your-own/07-online/`, then `make-your-own/08-marketplace/`.

## What only you decide
You type every key and password yourself, into the service that needs it. On your computer none is needed. Online, the settings are listed by name under "Secrets" in `ledger/CONTEXT.md`.

## The one check
After you sign in with the admin's address, http://localhost:8787/admin shows the admin's page.
