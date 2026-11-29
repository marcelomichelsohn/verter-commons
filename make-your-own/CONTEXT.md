# make-your-own/: a guide to making a commons of your own from this one

## What this is
A person wants their own version of Verter Commons and has asked you, their assistant, to help. In these files "you" is the assistant and "the person" is whoever asked. You start from a copy of this repository and do the steps below in order, one at a time. Each step is a folder with one CONTEXT.md: what to read, what to leave closed, what to do, what comes out, and what the person approves.

`README.md` in this folder is written for the person. If they haven't read it, show it to them first.

## Where you are
Open `yours/approvals.md`. The next step is the first one in the table below that has no line there. If the file doesn't exist, nothing has started: begin at 01. If `yours/` is there and the person says they haven't started, it came with the copy and is the record of the ledger this was copied from: remove it (that ledger's repository keeps it) and begin at 01.

`yours/` belongs to the person. It holds what they decided and approved while making their ledger, and it doesn't exist until step 01 writes its first file. Nothing in it names a real client or gives an amount from a real agreement.

## The steps
| Step | Folder | What comes out | What the person approves |
|---|---|---|---|
| What they want | 01-what-you-want/ | yours/what-you-want.md | the whole page |
| How they keep track today | 02-before/ | yours/before.md | that it says what they said |
| The plan | 03-plan/ | yours/plan.md | the plan, with each of their choices in it |
| A copy of their own | 04-your-own-copy/ | their own repository, first commit | making the repository, and the first push |
| The rules and the words | 05-rules-and-words/ | ../commons/ changed, the tests passing | what never happens and the terms of service, read whole |
| On their computer | 06-on-your-computer/ | the system running on their computer | their own walk through an agreement |
| Online | 07-online/ | the site at their address | signing up and signing an agreement on the live site |
| The marketplace | 08-marketplace/ | card payments in test mode | one sale, from the listing to the impressions |
| The look | 09-look/ | yours/mockups/, then ../style/ changed | the mockup, then the rendered pages |
| Made-up people | 10-made-up-people/ | ../cast/ rewritten and loaded | the list of made-up people, before it is loaded |
| A walk | 11-walk/ | yours/walks/, yours/after.md | each change the walk asks for |
| Opening | 12-open/ | the ledger open to people | the word that opens it |

When the person approves a step, add one line to `yours/approvals.md`: the date (yyyy-mm-dd), the step's folder, and their words as they said them. Only then open the next step.

An approval is the person saying yes to what a step produced, after seeing it. These are not approvals: "sounds good", said before they saw the page; "go on", said about something else; silence; a yes to the plan, taken as a yes to putting the site online. **NEVER write an approval the person didn't give, and NEVER start a step on the strength of an earlier one.** When in doubt, ask: "Do you approve this step?"

## What holds in every step
- **One question at a time.** Ask, wait for the answer, then ask the next. What the person already told you doesn't replace a question: turn it into one that confirms it or goes deeper.
- **The person decides.** Where there is a choice, give the options, what each one costs or risks, and the one you recommend. Write their answer in their words.
- **Keys, tokens and passwords are typed by the person,** into the service that needs them. **NEVER ask for one in the conversation. NEVER write one in a file, a commit message or a command you run.** If the person pastes one to you by mistake, say so and ask them to replace it at the service.
- **No real person's agreement in any file:** no name, amount, report or email. Examples are made up.
- **A rule and its check change together.** When a rule changes, change its test first, with a deliberately wrong case that must fail, and only then the code.
- **Words the public will read get a fresh reader first.** Before the person reads a changed page, give the file alone to an assistant with no memory of this work and ask what nobody would say aloud and what promises more than the system does. Follow `../commons/voice.md`.
- **Say only what you checked.** If you didn't run it or open it, say that.
- **Nothing goes online or becomes public without the person's word,** each time: a deploy, a push, a change to a live database, a repository made public. **NEVER run one of these because an earlier one was approved.**

## When you get stuck
Stop. Tell the person which step and which line, what you tried and what you saw. Don't skip the line and don't work around it: a step that can't be followed is a fault in this guide, and it is worth writing down in `yours/` for whoever maintains it.

## Do NOT
- Load `../hand-in/`: it belongs to the first ledger and is no part of making another one.
- Load a later step's folder before the step before it is approved.
- Change a file outside the step you are in.
