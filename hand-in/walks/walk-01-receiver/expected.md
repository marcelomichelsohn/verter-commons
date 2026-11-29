# walk-01: the receiver checks on her own agreement

Written before the walk. The protocol is in `../README.md`.

## Before the call
- The receiver accepted Marcelo's invitation, made her account and accepted the terms.
- Marcelo entered her agreement as signed outside the system. He attached the signed original, gave the date she agreed to the work, and confirmed it on his side.

## On the call, in this order
1. **She confirms the agreement as signed.** She opens it from her list, reads the terms, says whether they are the ones she signed, and presses "Confirm it here".
   Expected: the page says it was signed outside the system on that date with its original attached, and that both people confirmed it here.
2. **Marcelo records what she paid before today.** A session she gave him, and the first monthly fee.
   Expected: the payments page lists both, each with the day it happened and who entered it.
3. **Marcelo proposes a new version; she reads it and signs.** What she pays each month stops being a fee and becomes part of the price, paid in money in installments. One sentence says who pays the system's costs until the work ends.
   Expected: before she signs, she reads the table of what changed. It has a row for each of these, with the old and the new value:
   - the part paid in money, and when it is paid;
   - the total not paid in money (the revenue share and the sessions together);
   - the revenue share's total;
   - the monthly fee and its three lines, now empty;
   - other terms, with the new sentence about the costs.

   The new version is in force only after both have signed.
4. **In her own words: she says what she sees.** She opens her agreement and says, in her own words, without help:
   - what was agreed;
   - what she has paid so far, and in which form;
   - what is left, and in which form;
   - what changed between the version she signed and the new one.
   Expected: what she says matches the page. What is left in money is the whole money part, because no installment is due yet. Sessions left are the sessions agreed minus the one she gave. The revenue share left is its whole total. The fee paid is the one fee recorded.
5. **The refusal.** She goes to the address of an agreement she isn't a party to.
   Expected: the page says "Page not found", the same answer as for an address that doesn't exist, and nothing about the agreement.

## What would count as a failure here
Any of the cases in the protocol, and also: she can't find her agreement from the first page she sees after signing in; or she reads the page as saying she owes something different from what the agreement says.
