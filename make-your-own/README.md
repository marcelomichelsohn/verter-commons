# Make your own commons

Verter Commons is meant to be many ledgers, each small enough for the people in it to trust each other: a group in one city, or a group online that shares an interest. This folder is how you start yours. It is a guide your AI assistant follows with you, one step at a time, from what you want your ledger to be to a site people can use.

The steps come in the order the first ledger was built. The last ones come from its plan, because that build wasn't finished when this guide was written.

## What you need
- A copy of this whole repository on your computer.
- An AI assistant that can read and change files on your computer and run commands there. The first ledger was built with Claude Code. Any other assistant will work if it can do both.
- Time to answer questions. The assistant asks, you answer, and no step starts before you approve the one before it.
- For the steps that put it online: accounts you open yourself with Cloudflare (hosting, database, file storage), Resend (email) and Stripe (card payments, in test mode), and a domain name. The code is written for these services, and this guide doesn't cover any other.

## How to start
Open the repository's folder with your assistant and say:

    Read make-your-own/CONTEXT.md and start.

To pick it up again on another day, say the same sentence. The assistant reads what you have already approved and goes on from there.

## What happens, in order
It starts with questions, before any file changes: what you want your ledger to be, and how you keep track of agreements today. Then comes a plan of what will change, for you to approve. Then the copy gets a repository of its own, and the work goes in this order: the rules and the wording of the pages, a trial on your own computer, the site online, card payments in test mode, the look, made-up people so a visitor can see how the ledger works, a trial by someone who didn't build it while you watch, and the day you open it to people.

The table in `CONTEXT.md` lists each step with what comes out of it and what you approve.

## What's always up to you
- You approve each step, and approving one step doesn't approve the next.
- You type every key and password yourself. The assistant never sees one and never writes one in a file.
- You decide your ledger's rules. The assistant lays out each choice, what it costs, and which option it recommends.
- Nothing goes online and nothing becomes public until you say so, each time.

## What isn't done yet
- Nobody has followed this guide from start to finish yet. When it was written, on November 29, 2026, the first ledger had not yet been tried by someone who didn't build it, and had not been opened to people. Expect to get stuck. When you do, the assistant stops and tells you where.
- No real money moves. Card payments run in Stripe's test mode only, and there is no way yet to pay the people who sell in the marketplace directly with real money.
- The tools that generate and load the made-up people were made for the first ledger: its currency, its dates and its admin's name. The step on made-up people says what has to change in them.
- The commands that create the database and the file storage aren't written here. The assistant reads Cloudflare's current instructions for them.
- No tax or legal review of the rules has been done (see `commons/rules/not-decided.md`).
