# commons/: the rules and every word the public reads

## What this is
The single source of what Verter Commons allows, forbids and says. The pages read these files; the code enforces them.

## Files
| File | Holds | Read by |
|---|---|---|
| rules/principles.md | the compass (the question every agreement is tested against), why the commons exists, how a price is set, how value moves | the rules section of the Docs page |
| rules/hard-lines.md | what no agreement crosses, including the three conditions that keep a ledger shared | the rules section of the Docs page; ledger tests |
| rules/never-happens.md | what never happens, numbered | the Docs page; tests/never/ |
| rules/each-agreement-decides.md | what each agreement sets, in the order an agreement is made (price, money part, what is left with a percentage added, how that total is paid); each line says when it is required | the agreement form, which follows that order and works the amounts out |
| rules/defaults.md | apply unless an agreement says otherwise | the agreement form (prefilled) |
| rules/not-decided.md | open on purpose | the rules section of the Docs page |
| rules/text-only.md | the rules the system doesn't check, and what it does instead | anyone reading the rules next to the code |
| terms-of-service.md · alpha-warning.md | accepted before anything is used; the warning on every page | sign-up; every page |
| homepage/ | the name and the two sentences beside it (intro.md), the words above the network (network.md), the steps of an agreement with the line under them (steps.md) | the homepage |
| docs/ | one file per section of the Docs page; a line starting with `Shows:` names the rules files the section prints | the Docs page (/docs) |
| pages/ | the words on each page, one file per area | the pages |
| costs.md | the cost lines; their sum is the "cost" at the top of every page | every page |
| voice.md | how the commons speaks | anyone writing a file here |

## Rules for writing here
- Every line that sets a rule ends with `in force since: yyyy-mm-dd`.
- In rules/each-agreement-decides.md a field's line carries its key, its kind and when it applies in parentheses after the label (`optional`, `worked out`, `with a revenue share`, `with goods or services`, `when part of the price isn't paid in money`, or `before yyyy-mm-dd` for lines only agreements signed before that day have), and in rules/defaults.md a line that fills a field carries the key and the value in parentheses before the date. The system reads those parts; the pages don't show them.
- The commons calls the reader "you" and never says "I". Use few, common words, and state the limit in the same sentence as the promise. More in voice.md.
- Examples are made up.

## Do NOT
- Put a person's data here, real or made up (made-up people live in cast/).
- Promise what the system doesn't do.
