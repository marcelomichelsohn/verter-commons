# admin/remove-an-impression/: remove an abusive impression

## What this is
Removing an impression (what a buyer and a seller write about each other after a sale), or its reply, when it is abusive. A note saying it was removed appears where the text was.

## Load
- `commons/terms-of-service.md`, the section "Impressions": what people were told.
- `ledger/src/routes/after-sale.js`, the function `removeImpression`, only if the page doesn't do what the steps say.

## Do NOT load
- The database: the page is the only way to remove one, and it records who removed it and when.
- `cast/`.

## Steps
1. A report reaches you by email: each impressions page tells people to write to your `ADMIN_EMAIL` address. Ask for the link, or the name of the person written about.
2. Open `/people/<id>/impressions`, from the link or from "What people wrote about <name>" on one of the person's listings. The page opens only for an account with a role in the marketplace (provider, client or invited), and only when the person it is about has a listing or a purchase.
3. Read the impression and any reply. Decide.
4. Press "Remove as abusive" under the impression, or under the reply alone. No step asks you to confirm, and no page undoes it.
5. What follows:
   - The text becomes "Removed by the admin on <date>." Removing an impression also hides its reply.
   - Its writer can't write a new one for that sale; a removed reply can't be written again.
   - Nobody is emailed. To say why, write to them yourself.
   - The text stays in the database, along with your account and the time you removed it.

## What only you decide
Whether it is abusive. No file in `commons/` says what counts: the terms only say that you remove abusive impressions and that the removal shows. An impression someone dislikes isn't abusive for that reason alone.

## The one check
Reload the page: "Removed by the admin on <date>" appears where the text was, with no button under it.
