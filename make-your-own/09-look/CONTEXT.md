# 09-look/: the ledger's own look

## Why this step is here
The look comes after the pages work, so it dresses what people really do on each page and not a guess. The first ledger did it in this order. Its look is in `../../style/` and stays there until the person approves another.

## Read
- **This time:** `../yours/plan.md`, the part on `style/`; `../yours/what-you-want.md`.
- **Every time:** `../../style/CONTEXT.md`; `../../style/sign-off.md`; `../../commons/pages/` (the words of each page, one file per area); `../../ledger/src/routes/index.js` (which pages exist).
- **Do NOT load:** `../../ledger/src/money/`, `../../ledger/tests/` (except `tests/style/`), `../../cast/`.

## Do
If you are Claude, use the frontend-design skill for this whole step. Another assistant uses the best design help it has.

First ask the person: a look of their own, or the one it has? If they keep it, write their words in `../yours/approvals.md` and the step is done.

1. **Understand what the system does on every page.** Read the page words and the list of routes, run the system on the person's computer (step 06), and open each page as each kind of person: a visitor who isn't signed in, a provider, a client, a buyer, the admin. Write `../yours/pages.md`: each page, who sees it, what they come to do there, and what has to be open on it without a click (the first law in `style/CONTEXT.md`).
2. **Make mockups.** Save them in `../yours/mockups/<yyyy-mm-dd>-v<n>/`, the day and the version in the folder's name, starting at v1. A mockup is a plain HTML file that opens in a browser without the system running, one per page in `pages.md`. If you mock up only some pages, say which have none. Use made-up names and amounts only.
3. **Ask the person to approve the mockups.** If they ask for changes, make a new folder with the next version and leave the earlier ones as they are. Go on until they are satisfied.
4. **When they approve, put the approved mockups out as approved:** copy that version's folder to `../yours/mockups/approved/` and write the line in `../yours/approvals.md`, saying which version it was. From here on, `approved/` is what you build from.
5. **Back up the old version.** Tag the last commit before any file of the look changes:

       git tag look-before-<yyyy-mm-dd>

   The files at that tag are the old look, and `git diff look-before-<yyyy-mm-dd> -- style/ ledger/` shows everything that changed since.
6. **Build the new look in the real system, as a draft.** Work on a branch (`git switch -c look`) and don't put it online. Follow the approved mockups. `tokens.css` and `pack.css` are signed files: once you change either, `npm test` fails on the sign-off test, and that failure is correct for as long as this is a draft. Leave `sign-off.md` alone for now. The other stylesheets bring no color and no timing of their own: every value in them comes from `tokens.css`, and the same test checks it.
7. **Show the person the draft** running on their computer, on a computer screen and at a phone's width, and wait. Change what they ask and show it again, until they are satisfied.
8. **When they approve, save it as final.** Write the new size and fingerprint of each signed file in the table of `style/sign-off.md`, with the person's name, the day and their words, as the file asks:

       wc -c style/tokens.css style/pack.css
       shasum -a 256 style/tokens.css style/pack.css

   (On a computer without `shasum`, `sha256sum` gives the same fingerprint.) `npm test` passes again. Bring the branch into the main line (`git switch main`, then `git merge look`). Putting it online is the person's word, with the command of step 07.

## Comes out
`../yours/pages.md`; `../yours/mockups/` with every version and `approved/`; `../../style/` and the pages changed; `style/sign-off.md` with the new approval.

## The person approves
First the mockups (point 4), then the rendered pages of the draft (point 8). The second approval never follows from the first.
