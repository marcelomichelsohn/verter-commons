# style/: the look

## What this is
How Verter Commons looks: its colors, type, spacing and the parts the pages are built from. The pages in ../ledger/ read these files. Nothing here reads the pages.

Empty for now: the design is copied in once the final one is chosen. Until then the pages are plain.

## The first law (Marcelo, 26/11), for every page, before the look is chosen
Only what the person needs to act on right now is open on a page: where things stand, the next step, a change waiting for their signature. Everything else sits closed under its heading, and opens on a click (`<details>`), the way the homepage opens its drawers.

## A second rule (27/11)
A button that can't be undone never sits next to a link in a list. It lives on the thing's own page, with what it does said beside it.

## What it holds already
`public/free-pictures/`: the pictures a seller can pick for a listing that has none of its own, served as plain files. `CREDITS.md` in that folder lists each one with its author, its licence and the page it came from (all from Wikimedia Commons); the system reads that list, and a test checks that every file has its line.

## What it will hold, in the order to read it
1. The laws ⏳: what the look always does and never does.
2. tokens.css ⏳: the values (colors, type sizes, spacing).
3. The components ⏳: open only the one you need.
4. The sign-off ⏳: who approved the look, and when. If tokens.css changes, the sign-off is void and the look must be approved again.

> ⏳ = not written yet: it is created when the work first needs it.

## Changing how a page looks
- **Working inputs:** the page being changed.
- **Reference:** the laws and tokens.css.
- **Do NOT load:** the whole folder for a one-page change.
- **The one check:** the admin approves the rendered page.
