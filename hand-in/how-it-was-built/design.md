# The design: how it was laid out, and why

Marcelo approved the design on November 25, 2026. Decisions he made after that are listed at the end, each with its date. This is a public rewrite of the design's final version.

The project uses ICM (Interpretable Context Methodology): folders and plain files are the structure an AI agent reads and follows. Each folder says what it is for, what to read and what not to read, and where a human checks the work. Marcelo builds with Claude Code inside a factory of such workspaces. The factory moves a project through stages (spec, baseline, design, build), and no stage starts before he approves the one before it.

## Two levels

**A private workspace where the product is built.** It holds the build tasks in order, each with one human check, plus the video's workspace and the working notes. It stays private because it holds method and raw material the public doesn't need.

**The public repo, which is the product.** It is a git repo of its own, with every build step committed from the first one. It is made of small workspaces:

- `commons/`: the rules and every sentence the public reads, as files. The pages read them, and the code enforces them.
- `ledger/`: the code that runs one ledger, the shapes of its records, and the tests.
- `admin/`: the jobs of whoever keeps a ledger running, written so someone who didn't build it can do them. Marcelo is the admin of the first ledger. The task folders and runbooks inside `admin/` were written on November 29, 2026, in the last build task.
- `style/`: the look, copied from a design pack once Marcelo chose the final design.
- `cast/`: the made-up people and agreements, as files.
- `hand-in/`: what this build shows the judges. Nothing in it is loaded to run or change a ledger.

The entry file, `CLAUDE.md`, only points to the other files. If the code and a rules file disagree, the file is right and the code has a bug.

## Why each choice

**Rules and public words as files.** Marcelo wanted everything possible built as ICM workspaces. With the rules in `commons/`, changing what the commons says or allows means editing a file, and git records when it changed. Every line that sets a rule ends with the date it came into force. An agreement stores the day it was signed, so its page can list each rule that came in after it.

**Each item of "what never happens" is a test.** A rule written in a file is a request; a rule in code is a constraint. Each item of "what never happens" got a test with a deliberately wrong case that must fail and a clean case that must pass. A test that never fails proves nothing.

**The first real agreement tested the design before any code.** The design session went through the real client's agreement field by field and asked whether the record could hold it. It couldn't, in several places, and the design gained what was missing: a field for what the provider does and one for other terms; whether the share is counted on revenue or net profit; rules dated by when they came into force; entries for payments and units used outside the system, each showing who entered it; one currency per ledger; the provider's text in any language; "signed outside the system on a date", with the original attached; and "ends earlier if", next to the end date.

**Where the live data lives.** Everything people do lives in Cloudflare's database, which is private: accounts, agreements and their versions, signatures, entries, reports, listings, sales, messages, impressions (what a buyer and a seller write about each other), openings (the record of each look inside an agreement), contributions. Pictures and attached originals live in Cloudflare's file storage. The repo holds the shapes of the records, never the records. A database also gives totals and the units left, and it lets only one buyer take the last unit. Not chosen: one folder of files per agreement as the live store. It was closest to "everything as files", but that storage is private too, so the judges couldn't open those folders either, and nothing would stop two buyers taking the last unit at once. Marcelo chose the database on November 25, 2026, on one condition: a brief note telling the judges that this build is for them, and how a real one would protect people's data.

**The limit: whoever maintains the system can read the data.** The system's only door to an agreement records who came through it. Whoever holds the hosting account can read the stored data directly, and nothing records that. Marcelo's position, November 25, 2026: "This is the nature of the game. Whoever maintains the system will see the data." He added that this build, seen by judges, doesn't have to protect data the way a final one will. So nothing is encrypted. The limit is written right under the list of what never happens, in the terms of service, and in the note to the judges (`hand-in/data-protection.md`). Not chosen: putting the limit only in the terms and the note.

**No second copy for this build.** The only backup is the database's built-in restore. As Cloudflare's documentation read on November 25, 2026, that is a point in time within the last 7 days on the free plan, or 30 on the paid one, and a restore overwrites the whole database. Not chosen: a nightly encrypted copy, or nightly readable folders on Marcelo's computer.

**Licenses.** Marcelo wants anyone to copy the system. The code is under AGPL-3.0: anyone can copy, change and run it, and whoever changes it and lets people use the changed version over a network has to offer those people its source code (section 13 of `LICENSE`). The words (rules, terms, documentation) are under CC BY-SA 4.0. Marcelo holds the copyright until a foundation exists to hold it. Not chosen: MIT, or CC0. When the choice was made, the terms of each license were summarized from secondary sources, not read in full. The sentence above was checked against the license's own text on November 29, 2026. Nobody with legal training reviewed the choice.

**What the judges' link opens.** The product repo, including this folder, which rewrites the spec, the design and the build tasks for the public. Not chosen: the product repo without this folder, or the whole private project.

**Who walks.** A walk is a recorded session in which a person uses the live site for something of their own, with what should happen written and committed before it. The design asked for two: the receiver, a real client of Marcelo's, following her own agreement in her own account; and a provider at the front door, who signs up, writes an agreement and buys one listing. If no real provider signed up in time, someone who had never seen the site would stand in, and the walk would say so. Not chosen: only the receiver, or only a provider.

**A read-only look inside.** One click from the homepage, anyone can look inside the system as a made-up person: only made-up people, only agreements where both sides are made up, and each visit recorded in that agreement's history like any other opening. Not chosen: no view at all. Sign-up stays open, so anyone can also make an account.

**An empty database before the made-up people.** While the system was built, Marcelo's checks would leave test records in the live database. The design said the site would start again on an empty database before the made-up people were loaded, so those records are not what the judges see. Marcelo decided this on November 25, 2026.

**The cast check.** The live database is private, so a stranger can't see the records behind the homepage totals. A script, `cast/tools/check.py`, reads the public homepage and compares its totals with the cast files in the repo. It runs once, right after the made-up people are loaded into an empty database and before the real agreement is entered, and its output is committed. The README says that on that date the totals matched the cast, and that since then they also include real records.

**The look.** The design pack stays outside git, in its own workspace. It was copied into `style/` only after Marcelo chose the final design. Not chosen: moving the whole design workspace into this project.

**Testing and runbooks.** The design took the testing and runbook parts of a code template: a commands table, what must have tests and what doesn't, and runbooks for undoing a deploy, restoring data and a payment that doesn't show up. It left out a performance runbook and a planning folder. It required tests for the arithmetic of money and for every item of "what never happens", and none for page layout, wording or the look.

**Sign-in by email link.** No passwords are stored, and an invitation is the same kind of link.

## Weaknesses, said plainly

- The live records are not files. The judges see the shapes and the rules, not the records.
- Rule 1 of "what never happens" (nobody outside an agreement opens it without a record of who and when) holds against the system's pages, not against whoever holds the hosting account.
- Code is most of the work, and code is where the days before the deadline can go wrong.
- During the alpha, every test payment lands in one Stripe test account: sales and contributions alike. The system records them apart.
- If a provider breaks a promised date, the client's "owed" keeps showing until someone records otherwise. That part of an agreement is text only: the system doesn't check it.
- The guards that are hooks in Claude Code become plain instructions for someone using another assistant. The tests run either way.

## Deliberately not built, and what would change that

| Not built | Built when |
|---|---|
| The tour, a guided walk through the made-up people | the live presentation uses it |
| Paying many sellers directly | a second real seller |
| PayPal, Pix, crypto | a decision to add them; for now they are only named as possible (`commons/rules/not-decided.md`) |
| A second copy of the data outside Cloudflare | the alpha ends, or the first user outside the alpha joins |
| Stronger protection: encryption, and separating who maintains the system from who can read it | the same trigger |
| A readable bulk export of everyone's records by whoever maintains it | never, while rule 1 reads as it does (each person can download their own agreements) |
| Removing the made-up people from the live system | Marcelo picks the date |
| Ledgers connecting to each other | a second ledger exists |
| Real totals only on the homepage | Marcelo's call |
| A client's own customers' data | never: a hard line |

## Decisions after the design was approved

Each changed the design without reopening its approval.

- **November 25, 2026 (night).** The repo stays private on GitHub until the last task, then becomes public on Marcelo's word. The accounts and agreements are built and tested on his computer first, with the sign-in link printed to a log; a test makes sure that shortcut never reaches the live site. The privacy check before the repo goes public reads the whole git history, not only the final files, because the history goes public with it.
- **November 26, 2026.** Rule dates are written year-month-day, because the judges are in the United States and 05/11/2026 reads there as May 11. All base rules carry one common date by convention, said at the top of `commons/rules/principles.md`. Rule 2 ends "only first names, connections and totals". Marcelo sets up the service accounts himself, in the browser, and types every key into Cloudflare himself. The commons got an email account of its own. Crypto payment was taken out. Every test payment lands in one test account, his own. A listing from an agreement with a real person can't be bought during the alpha. Whatever doesn't work at the hand-in is labelled "not working yet" on the site and in the video. He chose the final design for the look.
- **November 27, 2026.** Contributing once needs no account; contributing every month needs one, so it can be stopped. The optional 5% a buyer can add counts toward the total contributed. The homepage became a short landing page, and the longer explanations moved to a Documentation page. The video's script started alongside the build.
- **November 28, 2026.** Names carry no "made up" label; every page says at the top that names are made up unless stated differently. The made-up people are loaded by a script, with invented dates, and follow today's rules; Marcelo types a few on camera for the video. The network shows each person's role by shape. The cost at the top of every page includes the domain and an estimated maintenance cost, and says which part is the estimate.
- **November 29, 2026.** A folder not in the design was added to the repo: `make-your-own/`, a guide an AI assistant follows with someone who wants to start a ledger of their own from this one. Its README says that when it was written nobody had followed it from start to finish.
