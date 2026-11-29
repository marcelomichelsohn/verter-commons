# The spec: what was asked for

The spec came out of an interview with Marcelo held from November 21 to November 24, 2026. He approved it on November 24, 2026. It was amended on November 25, 2026, by decisions he made while the design was being written. Dated notes were added on November 26 and 28, 2026. This public rewrite follows its final version and dates each change.

## What it is

Verter Commons is a commons where a provider records agreements with clients who pay part of the price in money and the rest with a share of their future revenue and with their own goods and services. A marketplace sells those goods and services for money. A public homepage shows the network and what flows through it.

Nobody owns it. Marcelo is a participant: a provider in the network, and the admin of the first ledger. The system's pages never say "I". The commons speaks, and says "you" to the reader.

## Who it is for

Solo AI builders and consultants who want to work with solo practitioners and small businesses they believe in, and other providers who sell their own work. People who use the system see web pages. The Lyceum's judges, and anyone who copies the system to run a ledger of their own, get a folder: this repo.

## The rules of the commons

- Small local ledgers, by city or shared interest, each run as a commons.
- Three conditions: no one takes possession of the ledger; no one does anything that could get it shut down; everyone who uses it is asked to help keep it running from the first day.
- Each ledger sets its own contribution, keeps its books open to everyone, and never lets one person carry the cost.
- Contributions are voluntary (decided November 24, 2026). Providers are asked for 2% of what they received through the system. A buyer can add 5% to a purchase. Anyone can give once or every month. Until a foundation exists, the money goes to Marcelo's Stripe account, and the totals are shown openly.
- The question behind every choice: does it increase the power of everyone involved to feel, think, act and desire?

## The pieces

All of them had to work on the live system by the hand-in.

1. **The homepage.** Public, no sign-in. A few words on what the commons is, the rest in sections the visitor can expand, and the network up front. At the top of every page: what running the system costs, what has been given, and a way to contribute.
2. **Accounts, invitations and roles.** A provider signs up alone. Clients come in when their provider invites them, and providers invite people to the marketplace. Everyone accepts the terms of service and sees the alpha warning first.
3. **Agreements.** The provider writes each one: the price; the money part (some money is always required); the revenue share above a baseline; the client's goods and services, with units and her own price; the date and format of her financial report; the end date; what happens if the business closes. The client reads it and signs. An agreement signed before a rule existed is kept as it was signed, and its page lists the rules that came in after it.
4. **Results.** On the agreed dates the client uploads her report, or the provider does if he manages her numbers. The system works out the revenue share owed. Both people see the same numbers.
5. **Marketplace listings.** The provider lists goods and services from an agreement, with a price, a picture and the units available. He can ask the client for pictures. With no picture, the system uses a free one. Each listing shows who let the seller in.
6. **Buying and paying.** The buyer pays inside the system, and the money goes straight to the seller. The sale becomes an entry in the agreement, the units go down, the buyer gets a voucher, and the seller and the client are told. The spec asked for card payments through Stripe and for crypto sent to the seller's wallet. Crypto was taken out on November 26, 2026 (see `build-tasks.md`). Card payments run in Stripe's test mode.
7. **The providers page.** Public. Each provider writes their own entry: what they offer and how to reach them.
8. **Impressions.** After a sale, the buyer writes about the seller and the seller about the buyer, in words, with no score. The person written about can reply once. The admin removes abusive ones, and the removal shows. Only people signed in to the marketplace see impressions (confirmed November 25, 2026).

Besides the system, the spec asked for a workspace for the look, one for the video, and the video itself, up to five minutes. Marcelo set the order: the system, then the video, then the live presentation.

## What never happens

As the product states them in `commons/rules/never-happens.md`:

1. No one other than the two people in an agreement can open it through the system without the system recording who did and when. Emailing the two people each time is planned, not built.
2. The public homepage never shows a last name, an amount from a single agreement, or a specific good or service: only first names, each person's role, connections and totals.
3. Marketplace money never passes through anyone in the middle. The only money through Marcelo is the voluntary contributions and the 5%, shown openly.
4. No agreement changes without both people signing, and every new version shows what changed.
5. No real money moves during the alpha.
6. A made-up person is never shown as real.
7. Nobody uses the platform before accepting the terms of service.
8. The system never steps into a dispute between the two people.

Right under the list: "One limit on rule 1: Whoever maintains the system can also read the stored data directly, and the two people aren't shown that it happened."

How some of these changed after approval:
- **Rule 1.** As approved on November 24, 2026, it promised that nobody outside an agreement would see its details without the two people being shown that it happened. On November 25, 2026, Marcelo accepted that "Whoever maintains the system will see the data", and the limit was added below the list. The wording about the record of who opened an agreement dates from November 26, 2026.
- **Rule 2.** On November 25, 2026, Marcelo read it as a rule about what the homepage shows, not a promise that nobody can work a figure out: "the rule is that we don't show it, not that we will prevent people from doing calculations to find out." So the real agreement counts in the homepage totals.
- **Rule 6.** As approved, every made-up name carried a "made up" label. Since November 28, 2026, names carry no label, and every page says at the top that names are made up unless stated differently.

## Hard lines

What no agreement crosses, in short (all of them are in `commons/rules/hard-lines.md`): a provider sees the full numbers of his own clients only; there is no deadline on what is owed in revenue share or goods and services, so a slow month never puts the client under pressure; the number of units is fixed at the start; personal information about a client's own customers never enters the ledger.

## Failure modes

What Marcelo feared: something fails during the live demo; the judges find the build not good enough; someone shows the idea can't work, or that a simpler solution exists.

The criticisms he expected: nobody will use it; it is confusing; people don't trust each other enough; this is utopia; it won't make money; it is easier to trade with one person; anyone can copy it. To that last criticism, his answer is that he wants anyone to copy it: he is not the owner, and he earns from setting up ledgers in other places, maintaining the main code, and consulting.

## Deliberately not included

Paying a helper with part of a client's revenue share (the providers page takes its place); the project board of an earlier demo; paying many sellers directly, for the hand-in; PayPal, Pix and other ways to pay; real money during the alpha; locking agreements so even the admin can't read them; impressions between a provider and his own client; scores; tax and legal analysis.

## Data on the day of the hand-in

Made-up people and agreements, plus one real agreement between Marcelo and a real client of his. It was signed before the system existed, and she agreed to have it entered.

## Questions left open

Where the live data lives, what the judges' link opens and the license were settled on November 25, 2026 (see `design.md`).

Still open on November 29, 2026:
- When the made-up people leave the live system: after the hand-in or after the live presentation. Marcelo's call.
- When the homepage stops counting the made-up network and shows real totals only. Marcelo's call.
- How each seller gets paid directly once more than one seller sells with real money.
- Which piece of evidence goes in the hand-in form, and the ask in the video: left to the video stage.
- The tour, a guided walk-through of the made-up people: built only if the live presentation uses it.
