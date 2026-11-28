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

// ---------- the pack's parts beyond the controls (B5, the second pass, 27/11) ----------
// Each is CSS only: the pack draws it from pack.css with no script (the site serves none).

// Where you are, and the way back up (pack breadcrumb). The last step is where you are.
//   crumbs([[href, words], …, [null, words]], label)
export function crumbs(items, label) {
  return html`<nav class="crumbs vc-crumbs" aria-label="${label}"><ol>${items.map(([href, words], i) => html`${i ? raw('<li class="sep" aria-hidden="true"></li>') : ''}<li>${href ? html`<a href="${href}">${words}</a>` : html`<span aria-current="page">${words}</span>`}</li>`)}</ol></nav>`;
}

// A place's own pages as tabs, one address each (pack tabs, with no script: the open
// tab is the page you are on, bark, its knot red).
//   linkTabs(label, [{ href, words, current }])
export function linkTabs(label, items) {
  return html`<nav class="tabs vc-tabs" aria-label="${label}">${items.map((i) => html`<a class="k tab${i.current ? ' is-on' : ''}" href="${i.href}"${i.current ? raw(' aria-current="page"') : ''}>${KNOT}${i.words}</a>`)}</nav>`;
}

// How far a thing has come (pack steps).
//   steps([{ words, state: 'done' | 'cur' | '' }], label)
export function steps(list, label) {
  return html`<ol class="steps vc-steps" aria-label="${label}" style="grid-template-columns:repeat(${list.length},minmax(0,1fr))">${list.map((s, i) => html`<li class="step${s.state ? ` ${s.state}` : ''}"${s.state === 'cur' ? raw(' aria-current="step"') : ''}><span class="n">${i + 1}</span><span class="lab">${s.words}</span><span class="fill"></span></li>`)}</ol>`;
}

// A notice across the view: what needs the person now, or what just happened (pack alert
// banner). kind: info (news), success (noted), warning (waiting), error (broken).
const AB_ICON = {
  info: raw('<svg class="i-info" viewBox="0 0 44 44"><path d="M10 7H34L37 10V38H13L10 35Z" class="f-teal s-ink" stroke-width="2.2" stroke-linejoin="round"/><path d="M10 7V35" class="s-ink" stroke-width="5"/><path d="M17 14H32V24H17Z" class="f-paper s-ink" stroke-width="1.8"/><path d="M19.5 18H29.5M19.5 21H26" class="s-ink" stroke-width="1.2"/></svg>'),
  success: raw('<svg class="i-success" viewBox="0 0 44 44"><path d="M11 26C18 14 26 32 33 20" class="s-ink f-no" stroke-width="6" stroke-linecap="round"/><path d="M11 26C18 14 26 32 33 20" class="s-paper f-no" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="26" r="7" class="f-verm s-ink" stroke-width="2.2"/><circle cx="34" cy="20" r="7" class="f-ink s-ink" stroke-width="2.2"/></svg>'),
  warning: raw('<svg class="i-warning" viewBox="0 0 44 44"><path d="M3 24C9 18 14 26 20 22" class="s-ink f-no" stroke-width="2.4" stroke-dasharray="2.4 3"/><circle cx="27" cy="22" r="8" class="f-paper s-ink" stroke-width="2.6" stroke-dasharray="4 3"/></svg>'),
  error: raw('<svg class="i-error" viewBox="0 0 44 34"><path d="M3 20C8 14 12 16 16 17" class="s-ink f-no" stroke-width="2.4"/><path d="M28 19C32 20 36 22 41 16" class="s-ink f-no" stroke-width="2.4"/><circle cx="16" cy="17" r="3.6" class="f-verm s-ink" stroke-width="1.6"/><circle cx="28" cy="19" r="3.6" class="f-verm s-ink" stroke-width="1.6"/></svg>'),
};
//   alert(kind, title, text, action = '')  action: a button or link block, already html
export function alert(kind, title, text, action = '') {
  return html`<div class="abed vc-alert"><div class="ab" role="${kind === 'error' ? 'alert' : 'status'}" data-kind="${kind}"><span class="abi" aria-hidden="true">${AB_ICON[kind]}</span>
    <div class="abt"><b>${title}</b>${text ? html`<p>${text}</p>` : ''}${action ? html`<div class="vc-alert-act">${action}</div>` : ''}</div></div></div>`;
}

// One neighbour or one offer on a read-only plate hung from a thread (pack card); only
// its button is a block. Several sit in cards().
//   card({ initials, name, sub, text, badges: [html], action, mint, now, picture })
export function card({ initials = null, name, sub = null, text = null, badges = [], action = '', mint = false, now = false, picture = '', attrs = '' }) {
  return html`<div class="card${mint ? ' mint' : ''}"${attrs}><i class="hang" aria-hidden="true"></i><div class="sh">
    ${picture}
    <div class="who">${initials ? html`<span class="av${now ? ' now' : ''}" aria-hidden="true">${initials}</span>` : ''}<div><b>${name}</b>${sub ? html`<span class="caps">${sub}</span>` : ''}</div></div>
    ${text ? html`<p>${text}</p>` : ''}
    ${badges.length ? html`<div class="bdgs">${badges.map((b) => html`<span class="bdg">${b}</span>`)}</div>` : ''}
    ${action}
  </div></div>`;
}
export const cards = (list, wide = false) => html`<div class="cards vc-cards${wide ? ' wide' : ''}">${list}</div>`;
export const initialsOf = (name) => String(name).trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

// Newest-first lines of the ledger (pack list): a number, who, an italic line, an action.
//   ledgerList({ head, count, label, rows: [{ n, title, sub, action, attrs }] })
export function ledgerList({ head, count = '', label, rows }) {
  return html`<div class="lst vc-lst"><div class="lhead"><span class="caps">${head}</span><span>${count}</span></div>
    <ul aria-label="${label}">${rows.map((r) => html`<li${r.attrs ?? ''}><span class="k2">${r.n ?? ''}</span><span class="w">${r.title}${r.sub ? html`<i>${r.sub}</i>` : ''}</span>${r.action ? html`<span class="vc-lst-act">${r.action}</span>` : ''}</li>`)}</ul></div>`;
}

// One figure that matters on the page, in solid ink on a mint plate (pack big number).
export function bigNumber(label, figure, sub = '', attrs = '') {
  return html`<div class="bign vc-bign"${attrs}><span class="caps">${label}</span><span class="num">${figure}</span>${sub ? html`<p class="sub">${sub}</p>` : ''}</div>`;
}

// A group of fields or facts under a caps heading, on a flat plate (the pack's settings block).
//   group(title, body, { tone: '' | 'mint' | 'tan', attrs })
export function group(title, body, { tone = '', attrs = '' } = {}) {
  return html`<section class="blk-plate vc-group${tone ? ` ${tone}` : ''}"${attrs}>${title ? html`<h2 class="caps">${title}</h2>` : ''}${body}</section>`;
}

// One thing on or off, as the pack's switch; a checkbox underneath, so it posts with the form.
//   toggle(input, words)  input: <input type="checkbox" …> with class="k sw" role="switch"
export const toggle = (input, words) => html`<div class="picks vc-picks"><label class="pick">${KNOT}<span class="swb">${input}<i class="k knob" aria-hidden="true"></i></span><span>${words}</span></label></div>`;

// What broke, that nothing was lost, and the one step (pack error state, on its vermilion
// hatching: the only place the hatching is used).
export function broke(caps, title, text, action = '') {
  return html`<div class="alertbed vc-broke"><div class="err" role="alert"><span class="caps">${caps}</span>
    <svg class="snapd broke" viewBox="0 0 320 34" aria-hidden="true"><g class="hl"><path class="s-ink f-no" stroke-width="2.4" d="M10 17C50 9 100 25 150 17"/><circle class="f-ink" cx="10" cy="17" r="5"/><circle class="end s-ink" stroke-width="1.6" cx="150" cy="17" r="4.5"/></g><g class="hr"><path class="s-ink f-no" stroke-width="2.4" d="M170 17C220 9 270 25 310 17"/><circle class="end s-ink" stroke-width="1.6" cx="170" cy="17" r="4.5"/><circle class="f-ink" cx="310" cy="17" r="5"/></g></svg>
    <h2 class="errbig">${title}</h2>${text ? html`<p>${text}</p>` : ''}${action}</div></div>`;
}
