# admin/change-a-rule/: change a rule

## What this is
Changing a line in `commons/rules/` and putting it live. The rules files are what the system follows: if the code and a file disagree, the file is right.

## Load
- The file you are changing; `commons/CONTEXT.md`, "Rules for writing here"; `commons/voice.md`.
- `commons/rules/defaults.md` (its first line) and `commons/rules/not-decided.md`.
- `ledger/CONTEXT.md`, "What must have tests".

## Do NOT load
- `cast/`, `hand-in/`, `ledger/src/` beyond what the change touches.

## Steps
1. Change the test first. Find the tests that read the rule. For a default, search the tests for its field name, for example `money_part`: `grep -rln "money_part" ledger/tests` (run on 2026-11-29: it listed the test files that read that field). An item of `never-happens.md` has a test in `ledger/tests/never/` and a deliberately wrong case next to it; after your change, that wrong case must still fail.
2. Change the line, ending it with `in force since: yyyy-mm-dd`, the day it goes live. Agreements signed before that day keep the terms they were signed with, and their pages list the rules that took effect after it.
3. Change the code, if the rule needs it.
4. In `ledger/`: `npm test`, then `npm run test:wrong`. Run on 2026-11-29: all passed, and every wrong case failed as it must.
5. The terms' version is a hash the system works out from `commons/terms-of-service.md` and `commons/alpha-warning.md` (`ledger/src/accounts/terms-version.js`). Change a word in either and everyone is asked to accept the terms again; nothing is numbered by hand. Changing only a rules file doesn't ask anyone to accept again.
6. Build without uploading: `WRANGLER_SEND_METRICS=false npx wrangler deploy --dry-run --outdir <a folder outside the repo>`. Run on 2026-11-29: it built and stopped before uploading.
7. Put it live: `WRANGLER_SEND_METRICS=false npx wrangler deploy`. Not run when this was written. The rules are built into the Worker, so the site changes only when this runs.
8. Commit the rule, its test and any code together.

## What only you decide
Whether a proposed change has been accepted, not what it says. Defaults change when the people who use the ledger change them together: anyone proposes, and it goes through unless someone shows it would leave a person less able to feel, think, act and desire. What `not-decided.md` lists stays open, and the system does nothing about it, until it is decided. No file says how a hard line (`commons/rules/hard-lines.md`) or an item of `never-happens.md` changes.

## The one check
On the live site, the Docs page (`/docs`) shows the new line with its date.
