# How people's data is protected in this build, and what a real ledger still needs

Written on November 29, 2026.

## This build is for the judges
It was made to be shown and tested, not to hold many people's agreements. Most of what you see in it is made up. The only real records are:
- one real client's agreement with Marcelo, entered with her permission, so the system could be tried on a real case;
- the account of anyone who signs up during the alpha, and whatever they write.

The warning at the top of every page tells people not to use the site with real clients yet. That one agreement is there because both people in it chose to test with it.

## What this build does
- **Only the two people in an agreement can open it.** Anyone else who goes to its address gets the same page as for an address that doesn't exist.
- **The admin can look inside an agreement, and the system records who and when before it shows anything.** The two people aren't told yet: the email to them is planned, not built.
- **The public homepage shows first names, roles, connections and totals.** It never shows a last name or an amount from one agreement. When a total is made up of only a few agreements, someone can still work out the amounts behind it.
- **You sign in with a link sent to your email.** There is no password, and the system stores only a fingerprint of each link.
- **You can download your own agreements at any time.**
- **The records live in the ledger's database, never in this folder.** The folder holds the shapes of the records, the rules and the code.

## What this build does not do
- **Whoever maintains the system can read the stored data directly, and nobody is shown that it happened.** The terms of service and the rules say so too.
- **Agreements aren't encrypted** beyond what the hosting company does with everything it stores.
- **Nothing copies the live data anywhere else.** The only way to recover lost data is the hosting company's own restore, which reaches back days and replaces the whole database.
- **You can't delete your account from the site.**
- **Records can be lost during the alpha.**

These companies hold part of the data: Cloudflare (the site, the database and the files), Resend (the emails with sign-in links) and Stripe (card payments, in test mode).

## What a ledger open to everyone needs first
None of this is built or started. It has to be built before the alpha ends and the site is used with real clients:
1. **Encrypt each agreement's details so that only the two people in it can read them.** Someone reading the database directly would then see nothing they could understand.
2. **Separate the person who maintains the system from the person who can open agreements.** Every look inside an agreement stays on record, and the two people get an email each time.
3. **Keep a second, encrypted copy of the data outside the hosting company,** made every night, so that losing the database doesn't lose the records.
4. **Let a person leave:** download everything of theirs and delete their account.

Until then, this is a test, and the site says so on every page.
