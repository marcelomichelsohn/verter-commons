# Runbook: a payment that doesn't show up

## When to use it
- A buyer paid for units in the marketplace and has no voucher.
- A payment arrived after its units were gone. The system writes no sale and marks the hold (the record that kept the units while the buyer paid) in `hold.paid_without_units_at`. No page lists these.

During the alpha every payment is in Stripe's test mode: no real money moves.

## Where to stop and decide
- **Never write a sale into the database by hand.** Recording a sale writes several records at once, among them an entry in an agreement. Only the system writes them.
- **Returning a payment** (Stripe calls it a refund) is your decision, made in Stripe. Nothing in the database records it: keep your own note.

## Steps
In `ledger/`, signed in to the ledger's Cloudflare account. Neither query was run on the live database when this was written; both ran on 2026-11-29 on an empty local copy (`--local`) and returned no rows.

**No voucher**
1. Ask the buyer to reopen the page Stripe sent them back to (`/checkout/<number>/done`, in their browser history). Each time it loads, it asks Stripe and writes the sale if the payment went through. Only that buyer can open it.
2. Still nothing: find the payment in Stripe's dashboard. During the alpha, its Checkout Session id starts with `cs_test_`. Not paid: nothing to fix.
3. Find its hold:

       WRANGLER_SEND_METRICS=false npx wrangler d1 execute DB --remote --command "SELECT id, sale_id, price, released_at, expires_at, paid_without_units_at FROM hold WHERE payment_session = '<the cs_test_ id>'"

   - `sale_id` filled: the voucher is on the buyer's purchases page.
   - `paid_without_units_at` filled: see below.
   - No row, or `price` isn't what Stripe took: the system can't match the payment, wrote nothing and marked nothing. Returning it is your decision, in Stripe.
4. If payments show up only when buyers come back, check `STRIPE_WEBHOOK_SECRET` ("Secrets" in `ledger/CONTEXT.md`): without the right one, the site refuses what Stripe sends.

**Paid after the units were gone**
1. List them:

       WRANGLER_SEND_METRICS=false npx wrangler d1 execute DB --remote --command "SELECT h.id, h.units, h.price, h.payment_session, h.paid_without_units_at, p.first_name, p.email FROM hold h JOIN person p ON p.id = h.buyer_id WHERE h.paid_without_units_at IS NOT NULL ORDER BY h.paid_without_units_at"

2. Find each payment in Stripe by `payment_session` and return it there, with Stripe's refund.
3. The site told the buyer only if they came back to it after paying. Write to them yourself.

## The check
No voucher: the hold's `sale_id` is filled and the buyer sees the voucher. Paid after the units were gone: Stripe shows the payment refunded.

## The database
Reads only `hold` (`id`, `units`, `price`, `payment_session`, `sale_id`, `released_at`, `expires_at`, `paid_without_units_at`, `buyer_id`) and the buyer's `person.first_name` and `person.email`.
