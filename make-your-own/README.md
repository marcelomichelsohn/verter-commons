# Make your own commons

Verter Commons is meant to be many ledgers, each small enough for the people in it to trust each other: a group in one city, or a group online that shares an interest. This folder is how you start yours. It is a guide your AI assistant follows with you, one step at a time, from what you want your ledger to be to a site people can use.

The steps follow the way the first ledger was built, in the same order.

## What you need
- A copy of this whole repository on your computer.
- An AI assistant that can read and change files on your computer and run commands there. The first ledger was built with Claude Code. Another assistant works if it can do those two things.
- Time to answer questions. The assistant asks, you answer, and no step starts before you approve the one before it.
- For the steps that put it online: accounts you open yourself with Cloudflare (hosting, database, file storage), Resend (email) and Stripe (card payments, in test mode), and a domain name. The code is written for these services, and this guide doesn't cover any other.

## How to start
Open the repository's folder with your assistant and say:

    Read make-your-own/CONTEXT.md and start.

To pick it up again on another day, say the same sentence. The assistant reads what you have already approved and goes on from there.

## What happens, in order
It starts with questions, before any file changes: what you want your ledger to be, how you keep track of agreements today, and a plan of what will change. Then the copy becomes yours, and the work goes in this order: the rules and the words, a trial on your own computer, the site online, card payments in test mode, the look, made-up people so a visitor can see how the ledger works, a walk by someone who didn't build it, and the opening.

The table in `CONTEXT.md` lists each step with what comes out of it and what you approve.

## What is always yours
- You approve each step, and approving one step doesn't approve the next.
- You type every key and password yourself. The assistant never sees one and never writes one in a file.
- You decide your ledger's rules. The assistant brings you each choice with what it costs and what it recommends.
- Nothing goes online and nothing becomes public until you say so, each time.

## What this guide doesn't do yet
- Nobody has followed this guide from start to finish yet. Its steps retrace how the first ledger was built, and when the guide was written, on the morning of November 29, 2026, that build had not reached the walk or the opening. Expect to get stuck. When you do, the assistant stops and tells you where.
- It doesn't move real money. Card payments run in Stripe's test mode only, and paying each seller directly with real money isn't built.
- The tools that write and load the made-up people were made for the first ledger: its currency, its dates and its admin's name. Step 10 says what has to change in them.
- The commands that create the database and the file storage aren't written here. The assistant reads Cloudflare's current instructions for them.
- No tax or legal review of the rules has been done (`commons/rules/not-decided.md`).
