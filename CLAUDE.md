# Verter Commons: entry file. It only routes; the rules live in commons/.

This folder holds a commons with three parts: a ledger where providers record agreements with clients who pay part in money and the rest with a share of their future revenue and with their own goods and services; a marketplace that sells those goods and services for money; and a public page that shows the network. Nobody owns the commons.

| You want to | Open | Don't load |
|---|---|---|
| Understand what it is and how it works | README.md, then commons/CONTEXT.md | ledger/src/ |
| Keep a ledger running (yours or this one): set up, look inside an agreement you are not part of, remove an abusive impression, publish costs, change a rule | admin/CONTEXT.md | cast/ |
| Change the code | ledger/CONTEXT.md | cast/; admin/runbooks/ unless the task names one |
| Change how it looks | style/CONTEXT.md | ledger/src/ beyond the page you change |
| Work with the made-up people and agreements | cast/CONTEXT.md | — |
| Add or rename a file | naming.md | — |
| Start a ledger of your own from this one | make-your-own/CONTEXT.md | hand-in/ |
| Check what this build claims, and the evidence | hand-in/CLAIMS.md, then hand-in/walks/ | everything else in hand-in/ |
| See how people's data is protected in this build | hand-in/data-protection.md | — |
| See how it was built (spec, design, build tasks, what went wrong) | hand-in/how-it-was-built/ | — |

Nothing in hand-in/ is loaded to run or change a ledger. Every rule the system follows is a file in commons/rules/. If the code and a rules file disagree, the file is right and the code has a bug.
