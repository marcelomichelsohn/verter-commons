# 11-walk/: someone who didn't build it uses it, while the person watches

## Why this step is here
A walk is someone using the live site for something of their own while the person watches and you take notes. The one who uses it is the walker. Whoever built a page can't see what a newcomer doesn't understand on it. In the first ledger, what should happen in a walk was written down and committed before the walk, so nobody could adjust it afterwards to fit what happened.

## Read
- **The person's:** `../yours/what-you-want.md`, the part "Who else touches it"; `../yours/before.md`.
- **The repository's:** `../../commons/rules/never-happens.md`; `../../commons/alpha-warning.md` as the person's ledger now has it.
- **Do NOT load:** `../../ledger/src/`. The walker gets the live site and the README, nothing else.

## Do
1. Choose the walker with the person: someone who didn't build it and hasn't seen it, ideally the first real client or the first provider other than the person. What the walker enters stays within what the ledger's own alpha warning allows.
2. Before the walk, write `../yours/walks/<nn>-<role>/expected.md`, named for the walker's role and never with the walker's name (`01-client/`, `02-provider/`):
   - the tasks, in plain words, the way the walker will hear them;
   - under each task, what should happen;
   - one thing the site must refuse, which the walker will try: opening an agreement they are not a party to.
   Commit this file alone, before the walk, so the history shows it came first.
3. The walk happens on the live site. The person is there and doesn't point, click or explain. If the walker asks for help, the person helps, and you note what was asked: a task done with help counts as a fault of the page, not of the walker.
4. After the walk, in the same folder:
   - `what-happened.md`: each task, what the walker did and said, where they needed help. Call the walker by their role. If the walk was recorded, the recording stays out of the repository.
   - `what-changed.md`: each change the walk calls for, numbered, in the site or in the README, each with the task that showed the need for it.
5. Put the questions of step 02 to the same people again and write `../yours/after.md`, with the same headings and the same units as `before.md`, and the date.
6. Make only the changes the person approves, each in its own commit.

## What comes out
`../yours/walks/<nn>-<role>/` with `expected.md`, `what-happened.md` and `what-changed.md`; `../yours/after.md`.

## The person approves
Each change in `what-changed.md`, by its number, before it is made. A walk shows that these walkers could use the site with the person in the room. It doesn't show that a stranger can.
