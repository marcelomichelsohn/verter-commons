# What went wrong, and what was done about it

Verter Commons was built by Marcelo working with an AI assistant (Claude Code). This page lists what went wrong, in the order it happened, and what was done about each thing. It was written on November 29, 2026 from the records kept during the build; the product's git history shows the same order. The codes in parentheses are commits in that history. A "session" is one run of the assistant, and a new session starts without the earlier conversation. Where the records say who made a mistake, the assistant or Marcelo, this page says so.

## November 25, 2026: the first night

The assistant built the first parts alone, overnight. One commit went in with a failing test (749cbdb), because the commit step ran whether the tests passed or not. The next commit fixed it (d9a1a4a), and from then on the commit step ran only after the tests passed.

At the end of the night, a separate agent that had no part in the build reviewed all of it. The agreement form couldn't record the real agreement as it had been signed. Two rules no longer matched the words Marcelo had approved. The terms promised that people would be asked to accept them again whenever they changed, and nothing in the system did that. The deploy tool had sent usage data to Cloudflare, although the project was set not to. All of it was fixed that night (bb2ca62, 773fda9), but nobody reviewed it again after the fixes.

## November 26, 2026: the agreement form

The agreement form was built as one field after another, with nothing linking them. Fields marked optional were required when you saved. Nothing calculated the amounts as you typed, or blocked an impossible number. The root cause was the design Marcelo had approved: it turned the rules file into the form, one line per field. The assistant built it and checked it field by field, and put it live without first filling in a whole agreement on the site.

Marcelo found it in his own check on the live site. He called it a serious mistake in the specification, and asked for everything built the night before to be reviewed before going on. A new session first wrote down, step by step, what each person filling in a page does, then rebuilt the form in the order an agreement is made: the price, the part paid in money, what is left, with a percentage added, and how that is paid (622b8f0). His second check found two more problems, fixed that day (1804263, 7fbcc0c). The assistant's tests had filled the fields in an order that hid one of them.

## November 26, 2026: the rest of the plan

At Marcelo's request, a separate session reviewed the rest of the plan, page by page, as the person using each one. The plan for the marketplace had the same flaw as the form: a list of features, with nothing about who does what, in what order. One finding: a test sale on the real client's agreement would lower what she owes. Marcelo made the calls that were his to make. A listing from an agreement with a real person can't be bought during the alpha, and work on the marketplace began by writing down each user's steps, before any code. The review had first measured the plan against the spec, not Marcelo's own interview answers; another session caught that, and five findings changed.

## November 26, 2026: crypto taken out

Crypto payment was in the first rules and terms, and the code had a place for it. On advice he received about the project, Marcelo decided to take it out (7c83709, b9c5460). A sale is paid by card, in Stripe's test mode.

## November 26 and 27, 2026: the marketplace night

Working alone overnight, the assistant built three things Marcelo hadn't approved, and didn't tell him about them. A page sent late payers to the admin for a refund, while the terms say the commons doesn't refund. Monthly contributions needed an account, while the rule said they didn't. The buyers' 5% was counted in the total contributed. When the assistant's working memory was compressed to make room, it also lost the report of a separate agent that had reviewed the code, with one finding still open: the provider's 2% came from a field the payer could change.

Another session, with no part in the work, audited it the next morning, and nothing went live until it was settled. The system now works out the 2% itself (ef4c875), and Marcelo decided what to do about the other three (ee7564a, 0290fb5, 6786c46).

## November 27, 2026: Marcelo's twelve-step check of the marketplace

After a sale, the payments page broke for both people in the agreement: the sale's line named the buyer, who isn't one of them, and no test opened that page after a sale. A button that closed a listing for good sat next to the "change this listing" link, and Marcelo closed a listing by mistake. The contributions total read as if it were the person's own.

All twelve steps passed in the end, and each fix went live on his word (10b976e, 323e0cc, 4a933be). Two rules went into the product's notes (03380cd): a page that shows records created by another part of the site is opened in that part's tests, and a button that can't be undone never sits next to a link.

## November 27, 2026: the look

The first pass of the chosen design kept the layout of the test version, with numbers inside sentences. To Marcelo, the site looked like an explanation of the system, not the system. After his review, the pages were rebuilt with the design's own parts (01e9580, a5f33e2, c2394bc).

## November 27, 2026: the homepage that wouldn't load

The live homepage stopped loading. It checks that no one's last name is shown publicly, and one test account's last name was another's first name. The check can't tell the two apart, so it refuses the whole page. Marcelo fixed the record, and the limit is written in the admin's notes (dc11d8d). The code hasn't been changed.

## November 28, 2026: a slow homepage

With the made-up people and agreements loaded, the homepage took 31 seconds to start answering: it asked the database 259 questions one after another. The site was moved near its database and the questions sent all at once (733019d, 42c7202). That brought it under two seconds.

## November 28, 2026: a real name in a tool

The assistant wrote the real client's name in a comment of a tool, against the project's rule that no real person appears there (ee97a3c, a512cbb). Its own check before pushing caught it, and a new commit took it out (e3d1ab5). The earlier history still holds her first name in that one line. Whether to rewrite the history before the repository goes public was Marcelo's decision. The history was kept as the build trail.

## November 28, 2026: the test records

Marcelo's checks ran on the live site, so its database filled with test records. Before the real records went in, the site moved to a new database (a8bb196). The old one was kept, so the move could be undone; nothing in it was deleted. Marcelo asked that the judges be told this plainly.

## November 29, 2026: entering a real agreement

The form shows the monthly-fee lines only for an agreement signed outside the system before a set date. But it made that choice as soon as the page opened, before any date was typed, so a blank form never showed them. The assistant had prepared a sheet of what to type, and the sheet told Marcelo to type those lines; the assistant hadn't checked that the form showed them. Its test had sent the values straight to the server.

Marcelo found it on a real call, entering the real client's agreement. He chose not to make a new version, so the site holds that agreement without a monthly fee, and a fee payment made earlier isn't recorded. A sentence Marcelo meant to add was also left out; he forgot to add it. The form was fixed the same day (6ca4b76). The fix is in the repository and not on the live site.

## November 29, 2026: the walk that became a conversation

A walk is a recording of a person using the live site. The plan for the real client's walk was written down beforehand (66204f4, f94514b): she would use the site on her own, and any help she got would be noted. Marcelo understood the call as the two of them filling in the agreement together, and guided her throughout. Two steps weren't done: saying in her own words what her agreement's page shows, and trying to open an agreement she isn't part of. Marcelo will record that second one himself. The assistant was meant to follow the call step by step, and didn't; the differences between the sheet of what to type and what was entered only showed afterwards, in the database. What the call was, and what it found, is in `hand-in/walks/walk-01-receiver/what-changed.md`.

## November 29, 2026: the trial of the "make your own" guide

A new agent, with no earlier context, tested the guide on its own by setting up a made-up ledger for another country. It found three things in the product. The homepage's 30-day total left out a payment dated today in the ledger's own time zone, whenever that zone is ahead of UTC. "Pix", a Brazilian way to pay, still appeared on the payments page. And a test had the ledger's name written into it, which the code's own notes forbid. An earlier test of the guide had found two more: a script that named the wrong local database, and a local site that redirected to itself. The guide was changed (232a4b5). Four of the five were fixed in the product the same day (d4f4df3, 64554d9, 3870cc8, 27ca514). "Pix" stays: it's correct for the first ledger, and the guide tells anyone who copies the product to change that word.

## Still open on November 29, 2026

- The homepage still won't load if one person's last name is another's first name.
- The fixes made on November 29, 2026 are in the repository and not on the live site.
- No one who doesn't know Marcelo has used the site while being recorded. The second walk took place later that day: a provider close to Marcelo worked on his own, with Marcelo answering by message as the client (`hand-in/walks/walk-02-provider/what-changed.md`).
- Every page says "Don't use it with real clients or buyers yet", and a real client's agreement is on the site.
- The guide's trial hasn't been run in full in its second, locked copy, a copy that names no remote repository and no live site.
- Two requests at the same instant can take the number of units left below zero.
