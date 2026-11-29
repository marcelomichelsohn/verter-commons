# 08-marketplace/: card payments, in test mode

## Why this step is here
A sale touches more people than anything else in the system: the seller, the buyer, the client who delivers, the admin. The first ledger's builder checked the marketplace by going through a sale as each of them, on the live site.

## Read
- **The person's:** `../yours/plan.md`, what it says about the marketplace.
- **The repository's:** `../../ledger/CONTEXT.md`, the section "Secrets" and the lines on `marketplace.js`, `checkout.js` and `after-sale.js`; `../../commons/rules/never-happens.md`, rules 3 and 5.
- **Do NOT load:** `../../cast/`, `../../style/`.

## Do
1. The person opens a Stripe account, or uses one they have, and stays in its test mode. The system refuses a live key when it starts, and refuses anything Stripe reports outside test mode.
2. The person types the test secret key in their own terminal, in `ledger/`:

       WRANGLER_SEND_METRICS=false npx wrangler secret put STRIPE_SECRET_KEY

3. In Stripe's test mode, the person creates a webhook that points at `/stripe/webhook` on the site's address, for the events named under "Secrets" in `ledger/CONTEXT.md`. They type its signing secret the same way, under the name `STRIPE_WEBHOOK_SECRET`.
4. `WRANGLER_SEND_METRICS=false npx wrangler secret list` shows both names.
5. During the alpha, a listing from an agreement with a real person can't be bought. For the sale below, the two people in the agreement are made-up accounts: `ledger/CONTEXT.md` says how an account gets marked as made up.

## What comes out
The marketplace taking test payments on the live site.

## The person approves
One sale, which they go through themselves on the live site, changing accounts as they go:
- the provider lists units from a made-up agreement;
- the client of that agreement adds a picture and a description;
- a buyer pays with one of Stripe's test cards and gets the voucher;
- the client marks it delivered;
- the buyer and the seller each write an impression;
- the admin removes one, and the removal shows where the text was.

Then one refusal: someone who is not a party to an agreement tries to open it, and gets the not-found page.
