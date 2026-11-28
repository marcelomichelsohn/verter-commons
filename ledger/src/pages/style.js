// The look, served as one stylesheet: the signed pack (tokens.css, pack.css, byte for byte;
// ../../../style/sign-off.md), the site's own frame (site.css) and the homepage's landing
// page (landing.css) and each group of pages' own placement (pages-*.css), in that order.
// Its address carries a fingerprint of the four files, so a browser can keep it for good
// and still gets the new one the moment a file changes.
import tokens from '../../../style/tokens.css';
import pack from '../../../style/pack.css';
import site from '../../../style/site.css';
import landing from '../../../style/landing.css';
import pagesAgreements from '../../../style/pages-agreements.css';
import pagesMarket from '../../../style/pages-market.css';
import pagesPeople from '../../../style/pages-people.css';

export const STYLESHEET = `${tokens}\n${pack}\n${site}\n${landing}\n${pagesAgreements}\n${pagesMarket}\n${pagesPeople}`;

// FNV-1a over the text: a short, stable fingerprint, not a security check.
function fingerprint(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export const STYLESHEET_PATH = `/style/${fingerprint(STYLESHEET)}.css`;

// The two faces the pack is drawn in. Loaded from Google Fonts, as the signed pack loads them.
export const FONTS_HREF = 'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Italiana&display=block';
