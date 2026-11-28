// What the marketplace pages draw alike (style/pages-market.css places it): the person's
// marketplace pages as tabs, a listing's picture or, without one, the pack's offer cap,
// figures as the pack's stat tiles, and a dated note (a message, an impression).
import { words } from '../commons.js';
import { html, raw, say } from '../pages/html.js';
import { linkTabs, group as packGroup } from '../pages/parts.js';
import { fromFreeKey } from './free-pictures.js';

const t = words('marketplace');
const common = words('common');

// The person's own marketplace pages: the marketplace, what they bought, and, when they
// apply (a provider sells, a client delivers), their sales and what they deliver.
export function marketTabs(ctx, here) {
  const p = ctx.person;
  const items = [
    { key: 'market', href: '/marketplace', words: say(common, 'nav_marketplace') },
    { key: 'purchases', href: '/purchases', words: say(t, 'purchases_title') },
  ];
  if (p.is_provider === 1 || here === 'sales') items.push({ key: 'sales', href: '/sales', words: say(t, 'sales_title') });
  if (p.is_client === 1 || here === 'deliveries') items.push({ key: 'deliveries', href: '/deliveries', words: say(t, 'deliveries_title') });
  return linkTabs(t('market_title'), items.map((i) => ({ ...i, current: i.key === here })));
}

const PICTURE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
// A listing has a picture of its own, or a free one picked for it.
export const hasPicture = (l) => Boolean(fromFreeKey(l.picture_key)) || (Boolean(l.picture_key) && PICTURE_TYPES.has(l.picture_type));

// The pack's offer cap, grown (catalog "Offer cap"): an offer fruiting on the thread. The
// listing without a picture shows it; nothing in it is a name, so it carries no label.
const CAP = raw(`<svg class="capsig up vc-cap" viewBox="40 20 300 160" aria-hidden="true" focusable="false">
  <path class="s-ink f-no" stroke-width="2.4" d="M40 140C120 134 240 146 340 138"/>
  <path class="s-ink f-no" stroke-width=".5" d="M190 168l-10 14M190 168l12 10M190 168l-14 3"/>
  <path class="s-ink f-no" stroke-width="1.4" d="M190 168V140"/>
  <circle class="f-ink" cx="190" cy="168" r="6"/>
  <g class="stem"><path class="f-paper s-ink" stroke-width="1" d="M184 140V72H196V140Z"/></g>
  <g class="capg"><path class="f-verm s-ink" stroke-width="1.4" d="M150 74C150 30 230 30 230 74Q190 84 150 74Z"/><path class="s-ink" stroke-width=".6" d="M158 76l3 6M172 78l1 7M190 79v7M208 78l-1 7M222 76l-3 6"/></g>
</svg>`);

// The picture of a listing in its frame, or the cap when it has none.
export function listingArt(l) {
  return html`<div class="blk-plate vc-art">${hasPicture(l)
    ? html`<img src="/listings/${l.id}/picture" alt="${t('listing_picture_alt', { description: l.description })}" width="480" height="360">`
    : CAP}</div>`;
}

// Figures that matter on the page, each on the pack's stat tile (a mint plate, the figure
// large). data-fig carries the key, so a test reads the figure, not the words around it.
//   tiles([{ key, label, value }])
export const tiles = (list) => html`<div class="pk-nums vc-tiles">${list.map((f) => html`<div class="pk-num" data-fig="${f.key}"><span class="caps">${f.label}</span><span class="fig">${f.value}</span></div>`)}</div>`;

// A dated note: who and when on a caps line, the words under it.
//   note({ head, text, mine, attrs })
export const note = ({ head, text, mine = false, attrs = '' }) => html`<li class="vc-note${mine ? ' mine' : ''}"${attrs}><span class="caps">${head}</span><div class="vc-note-t">${text}</div></li>`;

// The pack's settings plate under a small caps heading, marked data-m so the market's own
// stylesheet keeps the heading small (site.css draws a page's h2 large).
export const group = (title, body, { attrs = '', ...rest } = {}) => packGroup(title, body, { ...rest, attrs: html` data-m${attrs}` });
