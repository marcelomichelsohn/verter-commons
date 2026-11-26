# Verter Commons: entry file. It only routes; the rules live in commons/.

You are in the folder of a commons: a ledger where providers record agreements with clients who pay part in money and the rest in future results and their own goods and services, a marketplace that turns those goods and services into money, and a public page that shows the network. Nobody owns it.

| You want to | Open | Don't load |
|---|---|---|
| Understand what it is and how it works | README.md, then commons/CONTEXT.md | ledger/src/ |
| Keep a ledger running (yours or this one): set up, open an agreement, remove an impression, publish costs, change a rule | admin/CONTEXT.md | cast/ |
| Change the code | ledger/CONTEXT.md | cast/; admin/runbooks/ unless the task names one |
| Change how it looks | style/CONTEXT.md | ledger/src/ beyond the page you change |
| Work with the made-up people (type them in, the tour, the video) | cast/CONTEXT.md | — |
| Add or rename a file | naming.md | — |

Every rule the system follows is a file in commons/rules/. If the code and a rules file disagree, the file is right and the code has a bug.
