# style/: the look

## What this is
How Verter Commons looks: its colors, type, spacing and the parts the pages are built from. The pages in ../ledger/ read these files. Nothing here reads the pages.

The look is design C, "knot and thread": bark paper, ink, six colors with one job each, and everything you can press is a block tied in by a thread that ends in a knot.

## The first law (Marcelo, 26/11), for every page
Only what the person needs to act on right now is open on a page: where things stand, the next step, a change waiting for their signature. Everything else sits closed under its heading, and opens on a click (`<details>`), the way the Docs page opens its sections.

## A second rule (27/11)
A button that can't be undone never sits next to a link in a list. It lives on the thing's own page, with what it does said beside it.

## How the parts are used
- The main next step on a page is a teal block. Everything else you can press is a bark block. A button in a list is a small bark block.
- A refusal lies on the vermilion hatching. A note is mint. The alpha warning is the tan band at the top of every page.
- A made-up person always carries the "made up" badge, in text and in the network drawing (a dashed knot and the words under the name).

## Files, in the order to read them
1. `sign-off.md`: who approved the look, when, and the fingerprints of the two signed files. **If tokens.css or pack.css changes, the sign-off is void** and the look must be approved again.
2. `tokens.css`: the values (colors, type sizes, spacing, timings). Signed; never edited here.
3. `pack.css`: the parts (button, field, tabs, accordion, badge, empty state, the network drawing and the rest). Signed; never edited here.
4. `site.css`: the frame every page shares, and the plain HTML the pages write dressed as the parts. It adds no color, size or timing of its own; a test checks the colors and the timings.
5. `landing.css`: the homepage as a landing page (the cover, the row of steps, the blocks, the closing band). Served after site.css, under the same rule: no colour, size token or timing of its own, and the same test checks it.
6. `public/free-pictures/`: the pictures a seller can pick for a listing that has none of its own, served as plain files. `CREDITS.md` in that folder lists each one with its author, its license and the page it came from (all from Wikimedia Commons); the system reads that list, and a test checks that every file has its line.

The pages write the parts through one module, `../ledger/src/pages/parts.js`, so no page spells a part's markup itself. The four stylesheets are served together as one file by `../ledger/src/pages/style.js`.

## Changing how a page looks
- **Working inputs:** the page being changed, `site.css`.
- **Reference:** this file and `sign-off.md`. Open a part in `pack.css` only when the page uses it.
- **Do NOT load:** the whole folder for a one-page change.
- **The one check:** the admin approves the rendered page, on a phone and on a computer.
