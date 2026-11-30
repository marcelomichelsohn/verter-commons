# walk-01: how it compared with what was written before, and what changed

Written on November 29, 2026, the day of the call. The protocol is in `../README.md` and the expected steps are in `expected.md`; both were committed the day before. The transcript is in `transcript.md`, in the original Portuguese, with an English version in `transcript.en.md`.

## It was a guided conversation, not a walk on her own
The protocol says that Marcelo is on the call, signs what the agreement needs him to sign, and otherwise doesn't point, click or explain. That is not what happened. Marcelo wrote the agreement on his own shared screen and explained each part, and when the receiver shared hers he told her where to click. His words afterwards: "I didn't understand that she had to walk all by herself. I thought it would be a conversation between provider and client filling the agreement together."

So, by the protocol's own measure, every task she did counts as done with help, which the protocol counts as a failure. This walk doesn't show that a receiver can follow her agreement on her own.

What it does show: a real client created her account on the live site, opened her real agreement there and signed two versions of it from her own account, opened the payments-and-units page and the monthly-reports page, and bought from a made-up listing with a test card. Each of these is in the transcript, with the time it happened. The system's own records give the same order: her account, the first version recorded by Marcelo and confirmed by her, the purchase, the second version signed by both.

## Step by step, against `expected.md`

| Expected | What happened | By the protocol |
|---|---|---|
| Before the call: she has an account, and Marcelo has entered the agreement as signed outside the system. | Neither was done before. She made her account at the start of the call, and Marcelo wrote the agreement during it, on his screen. | not as written |
| 1. She opens the agreement, reads it, says whether these are the terms she signed, and confirms it. | She opened it and confirmed it. Marcelo told her where to find it and where to click (finding 3 below), and she skimmed the terms while he talked. The page said what was expected: signed outside the system on that date, the original attached, confirmed by both. | done with help |
| 2. Marcelo records what she paid before: one session, and the first monthly fee. | Not on the call. Marcelo entered the session afterwards. The fee was never recorded: see the first finding below. | not done on the call |
| 3. Marcelo proposes a new version; she reads the table of what changed and signs. | Done. He wrote it on his screen and sent her the link in a message. She opened it, saw the table and signed. She didn't go through the rows: he told her the table was "exactly what I changed". The rows aren't the ones `expected.md` lists, because the first version had no fee and the new sentence about costs was left out. | done with help |
| 4. In her own words, without help: what was agreed, what she has paid, what is left, what changed. | Not done. | not done |
| 5. The refusal: she goes to the address of an agreement she isn't part of. | Not done. Marcelo: "I didn't think the refusal was necessary. I can show that by myself." | not done |
| (not in `expected.md`) | She bought from a made-up listing with Stripe's test card, got the voucher, and saw the units left on the listing go from two to one. | done with help |

## What the call found

1. **The form had no place for the monthly fee.** The fee lines exist only for an agreement signed outside the system before the rule that ended fees. The form decided whether to show them when the page opened, before any date was typed, so on the form for a new agreement they never appeared, even for one signed outside the system. Marcelo looked for them on the call and didn't find them. As a result: the agreement on the site has no fee in either version, and the first fee the receiver had already paid has no record there. Marcelo chose not to write a third version for it: "I don't want to do a new version, so I am going to accept that we will not record the first fee payment."
2. **She read the whole site in Portuguese.** The site is in English, and her browser translated every page. The protocol counts a translation as help when the walker asks what a word means; here a machine translated everything, and nobody asked.
3. **She didn't find her agreement at first, and then didn't see what to do.** On her own page she read out the line about downloading her agreements. Marcelo pointed her to "Your agreements". The agreement he had just written appeared only after she reloaded the page. Once it was open she scrolled down to the terms and read out that Marcelo hadn't recorded it yet and that she hadn't confirmed it. The next step was higher up the page, and Marcelo took her there.
4. **The site doesn't tell the client that a version is waiting for her.** The provider gets a link to send, and the page says the system doesn't send it. When Marcelo said so, she asked where the link would be. He sent it in a message.
5. **Stripe's payment page took longer to open** on her computer than it does on Marcelo's.
6. **The total worked out from a percentage isn't exact.** The form calculates the total not paid in money from a percentage with two decimals. So when the two mean a round fraction more, the total comes out a few cents short of the round figure they had in mind. The form says what it does; the two signed the figure the form showed.
7. **Three terms differ from what was planned the day before,** all of them Marcelo's doing: he set the day the share is paid and the day the report is due, which the plan left empty; he added a second way to reach the goal that ends the agreement early; and he forgot the sentence saying who pays the running costs, so the commons' default applies.

## What changed because of it

| Change | Where | Status as of November 29, 2026 |
|---|---|---|
| The form for a new agreement now includes the fee lines, and shows them as soon as the date entered as signed outside the system is before the day the rule ended fees. | `ledger/src/agreements/terms-form.js`, commit `6ca4b76` | in this repository; not on the live site |
| The README says who the receiver is, what her agreement holds, and that she was guided. | `README.md` | in this repository |

Nothing was changed for findings 2 to 7. They are written here so the next person who works on those pages reads them first.

The README had 264 words before this work and 1,157 when this file was written. Most of the growth is not from the walk: the same day it gained the table "How it works, on one page", the two-minute check and the pointers to `hand-in/`. The earlier README is at commit `2859d79`.

The protocol says Marcelo approves each change before it lands. These two were made on November 29, 2026, while he was recording the video, without asking him about each one, for him to approve or reject as a whole before the repository goes public. Neither was on the live site that day.

## What is still missing

- **The refusal, done by a person and recorded.** Not in this walk. The test for it is `ledger/tests/agreements/outsiders.test.js`, which comes with a second case that breaks the rule on purpose and must fail.
- **Her own words.** Nobody asked her afterwards what she sees and what she owes.
- **A walk on her own.** This one doesn't count as one.
- **The transcript checked by ear against the recording.** The protocol asks for it. This one was put together from two automatic transcripts and checked against the recording at four points only.
- **The second walk, by a provider.** It took place later the same day: `../walk-02-provider/`.
