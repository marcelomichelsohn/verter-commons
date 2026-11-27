# The sign-off

The look of Verter Commons is design C, "knot and thread", chosen and signed by the admin, Marcelo, on November 26, 2026, in his words: "I sign off on this pack as it is."

Two files here are that signed pack, copied byte for byte. A test (`ledger/tests/style/sign-off.test.js`) compares each one with the fingerprint below, so a changed byte fails the tests.

| File | Bytes | SHA-256 |
|---|---|---|
| tokens.css | 18149 | 3bec1ce2743042b607ca53dcff1f070451910e2458d7dce8f71c1c08bb731e03 |
| pack.css | 112567 | 3c443e5eef89a439fb00a8896210bd2082a03b405e0c834c3b73b27b82cdc828 |

**If tokens.css or pack.css changes, this sign-off is void** and the look must be approved again, by the admin, on the rendered pages. A new fingerprint goes in this table only with that approval, dated.

pack.css was copied whole, including the CSS for the pack's own documentation pages, which this site doesn't use, so its bytes still match the signed pack.

site.css is not part of the pack. It fits the pack to the site's pages and adds no color, size or timing of its own: every value in it is a token from tokens.css, or a layout measure of the same kind the pack's own screens use. It has two checks: the same test makes sure it brings no color or timing of its own, and the admin approves the rendered pages.
