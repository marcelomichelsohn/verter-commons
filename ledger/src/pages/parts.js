// The pack's parts as the pages write them (../../../style/: pack.css draws them, site.css
// fits them to the site). One helper per part, so a page never spells the markup itself.
import { html, raw } from './html.js';

const KNOT = raw('<span class="kn" aria-hidden="true"></span>');

// The caret the pack draws on a block that folds something open.
export const CARET = raw('<svg class="car" viewBox="0 0 24 14" aria-hidden="true" focusable="false"><path d="M2 2L12 11L22 2" class="s-cur f-no" stroke-width="2.4"/><circle cx="12" cy="11" r="2.6" class="f-cur"/></svg>');

// The block you press: a teal block (the main act), bark (the others) or vermilion.
//   button(words, { type, look: 'teal' | 'bark' | 'verm', small, attrs })
// attrs: already-escaped HTML attributes (html`...`), e.g. html` data-copy`.
export function button(words, { type = 'submit', look = 'teal', small = false, attrs = '' } = {}) {
  const cls = ['k', 'b', look === 'teal' ? '' : look, small ? 'sm' : ''].filter(Boolean).join(' ');
  return html`<button type="${type}" class="${cls}"${attrs}>${KNOT}<span class="w">${words}</span></button>`;
}

// A link drawn as a block, for a step that is a page to go to rather than a thing done.
export function linkButton(href, words, { look = 'teal', small = false } = {}) {
  const cls = ['k', 'b', look === 'teal' ? '' : look, small ? 'sm' : ''].filter(Boolean).join(' ');
  return html`<a class="${cls}" href="${href}">${KNOT}<span class="w">${words}</span></a>`;
}

// A box you write in, with its label above and its help under it.
//   box({ id, label, control, help, error })  control: the <input> or <textarea>, as html
export function box({ id, label, control, help = null, error = null }) {
  return html`<div class="fld${error ? ' is-error' : ''}">
    <label for="${id}">${label}</label>
    <div class="k fbx">${KNOT}${control}</div>
    ${help ? html`<p class="help">${help}</p>` : ''}
    ${error ? html`<p class="help"><strong class="error">${error}</strong></p>` : ''}
  </div>`;
}

// One choice out of a few (radio) or a tick (checkbox), the knot beside the words.
export const pick = (input, words) => html`<label class="pick">${KNOT}${input}<span>${words}</span></label>`;

// A drawer: what a person doesn't need to act on right now, closed under its heading
// (style/CONTEXT.md, the first law). The pack's accordion row, on a native <details>.
//   drawer(title, body, { level: 2 | 3, open })
export function drawer(title, body, { level = 2, open = false } = {}) {
  const heading = level === 3 ? html`<h3>${title}</h3>` : html`<h2>${title}</h2>`;
  return html`<details${open ? raw(' open') : ''}><summary class="k acc-b">${KNOT}<span class="w">${heading}</span>${CARET}</summary>
    <div class="acc-p">${body}</div></details>`;
}

// Nothing here yet: the pack's empty state, the cap not grown, with its one next step.
export function empty(title, text, action = '') {
  return html`<div class="emp"><svg viewBox="0 0 110 110" aria-hidden="true" focusable="false">
    <path class="s-ink f-no" stroke-width="2.4" d="M4 92C40 89 70 95 106 91"/><circle class="f-ink" cx="55" cy="92" r="4"/><path class="s-ink f-no" stroke-width=".5" d="M55 92l-8 10M55 92l9 9M55 92v12M55 92l-12 2M55 92l11-3"/>
    <g class="ghost s-ink f-no" stroke-width="1.4"><path d="M51 92V52H59V92"/><path d="M28 54C28 24 82 24 82 54Z"/></g>
  </svg><div><h4>${title}</h4><p>${text}</p>${action}</div></div>`;
}
