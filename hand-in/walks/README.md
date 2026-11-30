# Walks: someone uses the live site, and the session is recorded

*This protocol was written on November 28, 2026, before the walks. Each walk's `what-changed.md` lists where the walk departed from it.*

A walk is a person using the live site for something of their own while the session is recorded. Each walk has its own folder. Before it starts, `expected.md` says what should happen; it is committed on its own, so git shows it was written first. After the walk the folder gets `transcript.md`, an English version next to it when the walk was in another language, and `what-changed.md`.

## Who walks
- **walk-01-receiver:** the receiver, a real client of Marcelo's, in her own account, keeping track of her own agreement.
- **walk-02-provider:** a provider who signs up, writes an agreement and buys one listing. If no real provider signs up in time, someone stands in, and the walk says so at the top.

## What the walker gets
The live site at https://vertercommons.org and this repo's README. Nothing else: no notes, no rehearsal on another copy of the site.

## What the walker is asked to do
Each `expected.md` lists the tasks in plain words, the way the walker hears them. Marcelo is on the call. In walk-01 he is also the other person in the agreement, so he signs what the agreement needs him to sign. Otherwise he doesn't point, click or explain.

## What counts as a failure
- The walker can't do a task without help.
- The walker does it, but believes something the page doesn't say, or misses something it does say.
- The page shows a figure or a sentence that doesn't match the agreement's own terms.

Help is allowed when the walker asks for it, and every time it happens the transcript marks it with what was said. A task done with help counts as a failure in `what-changed.md`. The site's words are English. When a walker asks what a word means, the translation counts as help.

## One refusal on record
In each walk, the walker tries one thing the site must never allow: opening an agreement they aren't a party to. The transcript shows what the site answered.

## What is recorded, and where
- The video and the automatic transcript of the whole call stay out of this repo because of their size.
- `transcript.md` holds what was said and done during the walk, checked against the video, with the time of each line. A walk in Portuguese also has `transcript.en.md`, with quoted lines kept as said and translated next to them.
- `what-changed.md` lists each change the walk caused in the site or the README. Marcelo approves each one before it lands. When the README changes, the file gives its word count before and after and the commit of the old one.

## What a walk doesn't prove
That the site works for people who don't know Marcelo. Each walker knew him, and he was on the call.
