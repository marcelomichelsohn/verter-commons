# Make your own commons

Verter Commons is meant to be many ledgers, each small enough for the people in it to trust each other: a group in one city, or a group online that shares an interest. This folder is how you start yours. It is a guide your AI assistant follows with you, one step at a time, from what you want your ledger to be to a site people can use.

The steps come in the order the first ledger was built. The last ones come from its plan, because that build wasn't finished when this guide was written.

## The method behind this guide
This folder is an ICM workspace (Interpretable Context Methodology). The folders set the order of the steps, each step's `CONTEXT.md` is its contract, and your progress is kept in the files in `yours/`. The first ledger was built the same way, in a factory that builds workspaces like this one: phase by phase, each phase approved before the next.

## What you need
- A copy of this whole repository on your computer.
- An AI assistant that can read and change files on your computer and run commands there. The first ledger was built with Claude Code. Any other assistant will work if it can do both.
- Time to answer questions. The assistant asks, you answer, and no step starts before you approve the one before it.
- For the steps that put it online: accounts you open yourself with Cloudflare (hosting, database, file storage), Resend (email) and Stripe (card payments, in test mode), and a domain name. The code is written for these services, and this guide doesn't cover any other.

## How to start
Open the repository's folder with your assistant and say:

    Read make-your-own/CONTEXT.md and start.

To pick it up again on another day, say the same sentence. The assistant reads what you have already approved and goes on from there.

To see it work before you answer anything, say this instead:

    Read make-your-own/CONTEXT.md and run the trial alone.

The assistant makes up a small ledger, builds it in a second copy next to yours, gets it running on your computer and writes you a report. Before it starts, it makes sure that copy can't send changes anywhere and doesn't point at any live site. Nothing goes online, your own copy isn't changed, and nothing about your own ledger is decided. A run takes a while: the first one took about an hour.

## What happens, in order
It starts with questions, before any file changes: what you want your ledger to be, and how you keep track of agreements today. Then comes a plan of what will change, for you to approve. Then the copy gets a repository of its own, and the work goes in this order: the rules and the wording of the pages, a trial on your own computer, the site online, card payments in test mode, the look, made-up people so a visitor can see how the ledger works, someone who didn't build it trying the site while you watch, and the day you open it to people.

The table in `CONTEXT.md` lists each step with what comes out of it and what you approve.

## What's always up to you
- You approve each step, and approving one step doesn't approve the next.
- You type every key and password yourself. The assistant never asks for one and never writes one in a file.
- You decide your ledger's rules. The assistant lays out each choice, what it costs, and which option it recommends.
- Nothing goes online and nothing becomes public until you say so, each time.

## What isn't done yet
- When this guide was written, on November 29, 2026, nobody had followed it from start to finish. The first ledger had been tried once by someone who didn't build it, with its builder guiding her, and it had not been opened to people. Expect to get stuck. When you do, the assistant stops and tells you where.
- No real money moves. Card payments run in Stripe's test mode only. With real money, each seller would be paid directly, and that part isn't built.
- The tools that generate and load the made-up people still have the first ledger's currency, dates and admin's name built into them. The step on made-up people says what has to change.
- The commands that create the database and the file storage aren't written here. The assistant reads Cloudflare's current instructions for them.
- No tax or legal review of the rules has been done (see `commons/rules/not-decided.md`).
