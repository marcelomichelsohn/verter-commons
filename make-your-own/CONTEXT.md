# make-your-own/: a guide to helping a person make their own commons from this one

## What this is
A person wants their own version of Verter Commons and has asked you, their assistant, to help. In these files "you" is the assistant and "the person" is whoever asked. "Their ledger" means their whole copy of the commons, not only the `ledger/` folder, which holds the code. You start from a copy of this repository and do the steps below in order, one at a time. Each step is a folder with one CONTEXT.md: what to read, what not to open, what to do, what comes out, and what the person approves.

`README.md` in this folder is written for the person. If they haven't read it, show it to them first.

The product has words of its own: ledger, provider, client, admin, opening, impression. `../commons/voice.md` says what each one means.

## Where you are
Open `yours/approvals.md`, in this folder. The next step is the first one in the table below that has no line there. If the file doesn't exist, nothing has started: begin at 01. If `yours/` is there but the person says they haven't started, it came with the copy: it is the record of the ledger this one was copied from. Remove it (that ledger's own repository keeps it) and begin at 01.

`yours/` belongs to the person. It holds what they decided and approved while making their ledger. Nothing in it names a real client or gives an amount from a real agreement.

## The steps
| Step | Folder | What comes out | What the person approves |
|---|---|---|---|
| What they want | 01-what-you-want/ | yours/what-you-want.md | the whole page |
| How they keep track today | 02-before/ | yours/before.md | that it says what they said |
| The plan | 03-plan/ | yours/plan.md | the plan, with each of their choices in it |
| A copy of their own | 04-your-own-copy/ | their own repository, first commit | making the repository, and the first push |
| The rules and the words | 05-rules-and-words/ | ../commons/ changed, the tests passing | `never-happens.md` and the terms of service, each read in full |
| On their computer | 06-on-your-computer/ | the system running on their computer | going through an agreement themselves |
| Online | 07-online/ | the site at their address | signing up and signing an agreement on the live site |
| The marketplace | 08-marketplace/ | card payments in test mode | one sale, from the listing to the impressions |
| The look | 09-look/ | yours/mockups/, then ../style/ changed | the mockup, then the rendered pages |
| Made-up people | 10-made-up-people/ | ../cast/ rewritten and loaded | the list of made-up people, before it is loaded |
| A walk: someone who didn't build it uses it | 11-walk/ | yours/walks/, yours/after.md | each change the walk calls for |
| Open to people | 12-open/ | the ledger open to people | the go-ahead that opens it |

When the person approves a step, add one line to `yours/approvals.md`: the date (yyyy-mm-dd), the step's folder, and their words as they said them. Only then open the next step.

An approval is the person saying yes to what a step produced, after seeing it. These are not approvals: "sounds good", said before they saw the page; "go on", said about something else; silence; a yes to the plan, taken as a yes to putting the site online. **NEVER write an approval the person didn't give, and NEVER start a step because an earlier step was approved.** When in doubt, ask: "Do you approve this step?"

## A trial with nobody answering
If the person asks you to run the trial alone, open `alone/CONTEXT.md` and follow it instead of the steps above. It covers steps 01 to 06 on one computer, with decisions you make up, in a second copy that can't push anywhere and can't reach a live site. It is never the default: without that request, every step waits for the person.

## What holds in every step
- **One question at a time.** Ask, wait for the answer, then ask the next. What the person already told you doesn't replace a question: turn it into one that confirms it or goes deeper.
- **The person decides.** Where there is a choice, give the options, what each one costs or risks, and the one you recommend. Write their answer in their words.
- **Keys, tokens and passwords are typed by the person,** into the service that needs them. **NEVER ask for one in the conversation. NEVER write one in a file, a commit message or a command you run.** If the person pastes one to you by mistake, say so and ask them to replace it at the service.
- **No real person's agreement in any file:** no name, amount, report or email. Examples are made up.
- **A rule and its check change together.** When a rule changes, change its test first, with a deliberately wrong case that must fail, and only then the code.
- **Words the public will read get a fresh reader first.** Before the person reads a changed page, give the file alone to an assistant with no memory of this work and ask what nobody would say aloud and what promises more than the system does. Follow `../commons/voice.md`.
- **Say only what you checked.** If you didn't run it or open it, say that.
- **Nothing goes online or becomes public without the person's go-ahead,** each time: a deploy, a push, a change to a live database, a repository made public. **NEVER run one of these because an earlier one was approved.**

## When you get stuck
Stop. Tell the person which step and which line, what you tried and what you saw. Don't skip the line and don't work around it: a step that can't be followed is a fault in this guide, and it is worth writing down in `yours/` for whoever maintains it.

## Do NOT
- Run the trial alone unless the person asked for it. A person who stops answering hasn't asked: wait.
- Load `../hand-in/`: it belongs to the first ledger and is no part of making another one.
- Load a step's folder before the previous step is approved.
- Change a file the current step doesn't ask you to change.
