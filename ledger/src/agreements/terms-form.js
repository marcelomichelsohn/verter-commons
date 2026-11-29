// The agreement's terms as a form that follows the order an agreement is made in
// (commons/rules/each-agreement-decides.md): the price, the part paid in money, what is
// left with a percentage added, and how that total is paid, in goods or services, in
// revenue share, or both. Each amount comes from the one before. The form shows the
// numbers as they are typed (a small script); readTerms works them out again on the
// server and refuses what doesn't add up, script or not.
import { versionFields, defaults, defaultSince, words } from '../commons.js';
import { html, raw, say } from '../pages/html.js';
import { field } from '../pages/form.js';
import { box, pick } from '../pages/parts.js';
import {
  formatAmount, formatMoney, formatDate, parseMoney, parseDate,
} from '../pages/format.js';
import { percentOf } from '../money/cents.js';

const t = words('agreements');

// Blank installment lines shown below the ones already filled.
const SPARE_INSTALLMENT_LINES = 3;
const MIN_INSTALLMENT_LINES = 6;

// The version fields grouped by heading, in the file's order: [{ title, fields }].
export function sections(list = versionFields()) {
  const out = [];
  for (const f of list) {
    if (!out.length || out.at(-1).title !== f.section) out.push({ title: f.section, fields: [] });
    out.at(-1).fields.push(f);
  }
  return out;
}

const byKey = () => new Map(versionFields().map((f) => [f.key, f]));
const labelOf = (key) => byKey().get(key).label;
export const anchorOf = (key) => `f-${key.replace(/_/g, '-')}`;

// Form-only inputs (not columns): which parts the client pays with, and the percentage
// added typed instead of the total.
const PAYS_GOODS = 'pays_goods';
const PAYS_SHARE = 'pays_share';
const ADDED_PERCENT = 'added_percent';

// ---------- an agreement signed before a rule existed ----------
// An agreement is kept as it was signed. For one signed outside the system on a day, a
// requirement that comes from a field dated later than that day doesn't apply, and a
// default dated later isn't filled in. A field marked "before" a date exists only for
// agreements signed before that day. An agreement signed in the system is signed today,
// so every rule applies to it.
//   signedOutsideOn  'YYYY-MM-DD' or null
// Returns { required: Set of keys no longer required, defaults: Set of keys not filled in }.
export function laterThan(signedOutsideOn) {
  const required = new Set();
  const noDefault = new Set();
  if (!signedOutsideOn) return { required, defaults: noDefault };
  for (const f of versionFields()) {
    if (f.inForceSince > signedOutsideOn) { required.add(f.key); noDefault.add(f.key); }
    const since = defaultSince(f.key);
    if (since && since > signedOutsideOn) noDefault.add(f.key);
  }
  return { required, defaults: noDefault };
}

// Whether a field marked "before" a date exists for this agreement.
const existsFor = (f, signedOutsideOn) => !f.before || (signedOutsideOn != null && signedOutsideOn < f.before);

// ---------- values as the form shows them (strings) ----------

const installmentInputs = (key, i) => [`${key}_amount_${i}`, `${key}_due_${i}`];

// A stored version row -> the strings the form shows.
export function formValuesFromVersion(row) {
  const values = {};
  for (const f of versionFields()) {
    const v = row[f.key];
    if (v == null) continue;
    if (f.kind === 'money') values[f.key] = formatAmount(v);
    else if (f.kind === 'installments') {
      const list = typeof v === 'string' ? JSON.parse(v) : v;
      list.forEach((item, i) => {
        const [a, d] = installmentInputs(f.key, i);
        values[a] = formatAmount(item.amount);
        values[d] = item.due;
      });
    } else values[f.key] = String(v);
  }
  if (row.added_percent != null) values[ADDED_PERCENT] = String(row.added_percent);
  if (row.goods_units != null) values[PAYS_GOODS] = 'on';
  if (row.share_percent != null && row.baseline != null) values[PAYS_SHARE] = 'on';
  return values;
}

// The defaults that fill a field outright. A default that depends on another field
// (the money part as a percent of the price) is applied when the form is read.
export function defaultFormValues() {
  const values = {};
  for (const [key, value] of Object.entries(defaults())) {
    if (typeof value === 'object') continue;
    values[key] = String(value);
  }
  return values;
}

// ---------- reading the form back ----------

const PERCENT = /^\d+(?:\.\d+)?$/;
const WHOLE = /^\d+$/;

// One field's string -> { value } or { error }. Empty -> { value: null }.
function readOne(f, raw) {
  const s = (raw ?? '').trim();
  if (s === '') return { value: null };
  const label = f.label;
  switch (f.kind) {
    case 'text': return { value: s };
    case 'money': {
      const v = parseMoney(s);
      return v === null ? { error: t('error_money', { label }) } : { value: v };
    }
    case 'percent': {
      const p = s.replace(/%$/, '').trim();
      const v = PERCENT.test(p) ? Number(p) : NaN;
      return Number.isFinite(v) && v <= 100 ? { value: v } : { error: t('error_percent', { label }) };
    }
    case 'number': {
      const v = WHOLE.test(s) ? Number(s) : NaN;
      return Number.isSafeInteger(v) && v >= 1 ? { value: v } : { error: t('error_number', { label }) };
    }
    case 'day of the month': {
      const v = WHOLE.test(s) ? Number(s) : NaN;
      return v >= 1 && v <= 31 ? { value: v } : { error: t('error_day', { label }) };
    }
    case 'date': {
      const v = parseDate(s);
      return v === null ? { error: t('error_date', { label }) } : { value: v };
    }
    case 'choice':
      return f.choices.includes(s) ? { value: s } : { error: t('error_choice', { label }) };
    default:
      throw new TypeError(`no reader for the kind ${f.kind}`);
  }
}

// The installment lines -> { value: [{ amount, due }] sorted by date, or null } or { error }.
function readInstallments(f, form) {
  const indexes = new Set();
  for (const k of Object.keys(form)) {
    const m = k.match(new RegExp(`^${f.key}_(?:amount|due)_(\\d+)$`));
    if (m) indexes.add(Number(m[1]));
  }
  const list = [];
  for (const i of [...indexes].sort((a, b) => a - b)) {
    const [a, d] = installmentInputs(f.key, i);
    const amountText = (form[a] ?? '').trim();
    const dueText = (form[d] ?? '').trim();
    if (amountText === '' && dueText === '') continue;
    const amount = parseMoney(amountText);
    const due = parseDate(dueText);
    if (amount === null || amount <= 0 || due === null) return { error: t('error_installment_line') };
    list.push({ amount, due });
  }
  list.sort((x, y) => (x.due < y.due ? -1 : x.due > y.due ? 1 : x.amount - y.amount));
  return { value: list.length ? list : null };
}

const SHARE_KEYS = ['share_percent', 'share_counted_on', 'baseline', 'share_pay_day', 'report_by', 'report_day'];
const GOODS_KEYS = ['goods_unit', 'goods_unit_price', 'goods_units'];
const isOn = (v) => v === 'on' || v === 'yes' || v === '1';

// The amounts of an agreement, worked out from what was typed. Every page and the
// script show these same numbers.
//   rest      price minus the part paid in money
//   total     the total not paid in money (rest plus the percentage added)
//   goods     what the units are worth
//   share     what the revenue share pays in total (total minus goods)
export function amountsOf(row) {
  const rest = row.price != null && row.money_part != null ? row.price - row.money_part : null;
  const goods = row.goods_units != null && row.goods_unit_price != null ? row.goods_units * row.goods_unit_price : 0;
  const total = row.not_in_money_total;
  const share = total != null ? total - goods : null;
  return { rest, total, goods, share };
}

// The percentage added, worked out from the total, to two decimals (for the page).
const addedPercentOf = (rest, total) => (rest > 0 ? Math.round(((total - rest) * 10000) / rest) / 100 : null);

// The posted form -> { row, errors }. row holds one value per version field, ready to
// store: integer cents, numbers, 'YYYY-MM-DD', installments as an array, null for empty.
// errors: [{ key, message }], key being the field to send the person to.
//   signedOutsideOn  for an agreement signed outside the system: the rules dated after
//                    that day don't apply to it (see laterThan)
//   today            'YYYY-MM-DD'; with it, a new agreement's end date can't be in the past
export function readTerms(form, { signedOutsideOn = null, today = null } = {}) {
  const later = laterThan(signedOutsideOn);
  const applies = (key) => !later.required.has(key);
  const row = {};
  const errors = [];
  const refuse = (key, message) => errors.push({ key, message });
  const unreadable = new Set();
  for (const f of versionFields()) {
    // A line this agreement doesn't have (one marked "before" a later day) is ignored,
    // whatever was typed in it: the new-agreement form carries it hidden until a day is typed.
    if (!existsFor(f, signedOutsideOn)) { row[f.key] = null; continue; }
    const r = f.kind === 'installments' ? readInstallments(f, form) : readOne(f, form[f.key]);
    if (r.error) { refuse(f.key, r.error); unreadable.add(f.key); }
    row[f.key] = r.error ? null : r.value;
    if (f.workedOut) row[f.key] = null;
  }
  const missing = (key) => applies(key) && row[key] == null && !unreadable.has(key);
  const need = (key, message = t('error_required', { label: labelOf(key) })) => {
    if (missing(key)) refuse(key, message);
  };

  // The money part's default is a percent of the price.
  for (const [key, value] of Object.entries(defaults())) {
    if (typeof value === 'object' && row[key] == null && !unreadable.has(key) && row[value.of] != null && !later.defaults.has(key)) {
      row[key] = percentOf(row[value.of], value.percent);
    }
  }

  // The lines every agreement has.
  for (const f of versionFields()) {
    if (f.optional || f.when || f.workedOut || f.before || f.kind === 'installments') continue;
    need(f.key);
  }
  if (row.price === 0) refuse('price', t('error_price_zero'));

  // Some part of the price is always money (hard-lines.md), never more than the price.
  if (applies('money_part') && row.money_part != null && row.money_part <= 0) refuse('money_part', t('error_money_part_zero'));
  if (row.money_part != null && row.price != null && row.money_part > row.price) refuse('money_part', t('error_money_part_over_price'));

  // When the money is paid: needed whenever there is money to pay; the lines add up to it.
  if (row.money_part > 0 && !row.money_installments && !unreadable.has('money_installments')) {
    refuse('money_installments', t('error_installments_missing'));
  }
  if (row.money_installments && row.money_part != null) {
    const sum = row.money_installments.reduce((total, i) => total + i.amount, 0);
    if (sum !== row.money_part) {
      refuse('money_installments', t('error_installments_sum', { sum: formatAmount(sum), part: formatAmount(row.money_part) }));
    }
  }

  // What is left, with the percentage added: the total, typed or worked out from the percentage.
  // An agreement signed before the money part was a rule can have none: all of the price is left.
  const moneyPart = row.money_part ?? (applies('money_part') ? null : 0);
  const rest = row.price != null && moneyPart != null && row.price >= moneyPart ? row.price - moneyPart : null;
  const paysGoods = isOn(form[PAYS_GOODS]);
  const paysShare = isOn(form[PAYS_SHARE]);
  if (rest === null || rest === 0) {
    for (const k of ['not_in_money_total', ...GOODS_KEYS, 'share_cap', ...SHARE_KEYS]) row[k] = null;
    row.added_percent = null;
    return finish(row, errors, { signedOutsideOn, today });
  }

  if (row.not_in_money_total == null && !unreadable.has('not_in_money_total')) {
    const typed = (form[ADDED_PERCENT] ?? '').trim().replace(/%$/, '');
    if (typed !== '') {
      const p = PERCENT.test(typed) ? Number(typed) : NaN;
      if (Number.isFinite(p)) row.not_in_money_total = rest + Math.round((rest * p) / 100);
      else refuse('not_in_money_total', t('error_added_percent'));
    }
  }
  if (row.not_in_money_total == null && !unreadable.has('not_in_money_total') && errors.every((e) => e.key !== 'not_in_money_total')) {
    refuse('not_in_money_total', t('error_total_missing'));
  }
  const total = row.not_in_money_total;
  if (total != null && total < rest) refuse('not_in_money_total', t('error_total_below_rest', { rest: formatAmount(rest) }));
  row.added_percent = total != null && total >= rest ? addedPercentOf(rest, total) : null;

  // How the total is paid: goods or services, revenue share, or both.
  if (!paysGoods && !paysShare) refuse(PAYS_GOODS, t('error_pays_none'));

  if (paysGoods) {
    for (const k of GOODS_KEYS) need(k, t('error_goods_missing', { label: labelOf(k) }));
    if (applies('goods_unit_price') && row.goods_unit_price === 0) refuse('goods_unit_price', t('error_unit_price_zero'));
  } else {
    for (const k of GOODS_KEYS) row[k] = null;
  }

  const { goods } = amountsOf(row);
  if (total != null && goods > total) {
    const fit = row.goods_unit_price > 0 ? Math.floor(total / row.goods_unit_price) : 0;
    refuse('goods_units', t('error_goods_over_total', {
      units: row.goods_units, worth: formatAmount(goods), total: formatAmount(total), fit,
    }));
  }
  const shareTotal = total != null && goods <= total ? total - goods : null;

  if (paysShare) {
    for (const k of SHARE_KEYS) need(k, t('error_share_line_missing', { label: labelOf(k) }));
    if (applies('share_percent') && row.share_percent === 0) refuse('share_percent', t('error_share_percent_zero'));
    if (shareTotal === 0) refuse(PAYS_SHARE, t('error_share_nothing_left'));
    row.share_cap = shareTotal;
  } else {
    for (const k of SHARE_KEYS) row[k] = null;
    row.share_cap = null;
    if (shareTotal > 0) {
      const more = row.goods_unit_price > 0 ? Math.floor(shareTotal / row.goods_unit_price) : 0;
      refuse(PAYS_SHARE, more > 0
        ? t('error_left_whole_units', { left: formatAmount(shareTotal), more })
        : t('error_left_not_whole_unit', { left: formatAmount(shareTotal) }));
    }
  }
  return finish(row, errors, { signedOutsideOn, today });
}

function finish(row, errors, { signedOutsideOn, today }) {
  if (today && !signedOutsideOn && row.end_date && row.end_date < today) refuse(errors, 'end_date', t('error_end_past'));
  // One message per field and reason, in the order of the form.
  const order = [...versionFields().map((f) => f.key)];
  order.splice(order.indexOf('not_in_money_total') + 1, 0, PAYS_GOODS);
  order.splice(order.indexOf('share_cap') + 1, 0, PAYS_SHARE);
  const seen = new Set();
  const unique = errors.filter((e) => {
    const id = `${e.key}|${e.message}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  unique.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  return { row, errors: unique };
}

function refuse(errors, key, message) { errors.push({ key, message }); }

// A version row as the database stores it (installments as JSON text), with the
// percentage added worked out from the total.
export function rowForStorage(row) {
  const out = {};
  for (const f of versionFields()) {
    const v = row[f.key];
    out[f.key] = f.kind === 'installments' && v != null ? JSON.stringify(v) : v;
  }
  out.added_percent = row.added_percent ?? null;
  return out;
}

// ---------- the form ----------

function helpFor(f) {
  const parts = [];
  if (f.help) parts.push(f.help);
  if (f.example) parts.push(t('field_example', { example: f.example }));
  const d = defaults()[f.key];
  if (d && typeof d === 'object') parts.push(t('default_percent_of', { percent: d.percent, field: labelOf(d.of) }));
  return parts.join(' ');
}

const kindInput = { money: 'decimal', percent: 'decimal', number: 'numeric', 'day of the month': 'numeric' };

function installmentsInput(f, values, error) {
  const filled = Object.keys(values).filter((k) => k.startsWith(`${f.key}_amount_`)).length;
  const lines = Math.max(MIN_INSTALLMENT_LINES, filled + SPARE_INSTALLMENT_LINES);
  const rows = [];
  for (let i = 0; i < lines; i += 1) {
    const [a, d] = installmentInputs(f.key, i);
    rows.push(html`<li class="installment">
      ${box({ id: a, label: t('installment_amount_label'), control: html`<input id="${a}" type="text" name="${a}" value="${values[a] ?? ''}" inputmode="decimal" data-installment>` })}
      ${box({ id: d, label: t('installment_due_label'), control: html`<input id="${d}" type="date" name="${d}" value="${values[d] ?? ''}">` })}</li>`);
  }
  return html`<fieldset class="installments vc-installments" id="${anchorOf(f.key)}" tabindex="-1"${error ? html` aria-invalid="true"` : ''}><legend>${f.label}</legend>
    <small>${helpFor(f)} ${t('installments_help')}</small>
    <ol>${rows}</ol>
    <p class="worked-out" data-out="installments-left"></p>
    ${error ? html`<strong class="error">${error}</strong>` : ''}</fieldset>`;
}

function input(f, values, { exempt, errorOf }) {
  const optional = f.optional || exempt.has(f.key);
  const common = {
    name: f.key,
    id: anchorOf(f.key),
    label: optional ? t('optional_label', { label: f.label }) : f.label,
    value: values[f.key] ?? '',
    help: helpFor(f),
    // The browser doesn't insist: lines that depend on a part are checked on the server.
    required: false,
    error: errorOf(f.key),
    inputmode: kindInput[f.kind] ?? null,
  };
  switch (f.kind) {
    case 'installments': return installmentsInput(f, values, errorOf(f.key));
    case 'text': return field({ ...common, type: 'textarea' });
    case 'date': return field({ ...common, type: 'date' });
    case 'choice': return field({
      ...common, type: 'radio', options: f.choices.map((c) => ({ value: c, label: c })),
    });
    default: return field(common);
  }
}

const checkbox = (name, label, values, error) => html`<div class="picks" id="${anchorOf(name)}" tabindex="-1">${pick(html`<input type="checkbox" class="k ck" name="${name}"${isOn(values[name]) ? html` checked` : ''}>`, label)}
  ${error ? html`<strong class="error">${error}</strong>` : ''}</div>`;

// One part of the form on a plate, its heading the plate's caps title (the pack's settings
// block), still a fieldset so the heading names the fields in it.
//   attrs  already-escaped attributes (html`...`): an id to link a refusal to, a data-part
export const setPlate = (title, body, attrs = '') => html`<fieldset class="blk-plate vc-group vc-set"${attrs}><legend class="caps">${title}</legend>
  ${body}</fieldset>`;

// The fieldsets of the terms, in the order of each-agreement-decides.md, with the
// worked-out lines between them.
//   values           what the form shows
//   exempt           the keys an older agreement doesn't need (laterThan().required)
//   signedOutsideOn  which "before" fields exist
//   errors           [{ key, message }] from readTerms, shown next to each field
//   outsideAllowed   the form asks for the day it was signed outside (a new agreement): every
//                    "before" field is drawn, in an element the script shows only while the day
//                    typed is earlier than the field's day (data-before, data-older); without
//                    the script it shows until a later day comes back from the server,
//                    and readTerms keeps nothing from it for an agreement that isn't older
export function termsInputs(values, {
  exempt = new Set(), signedOutsideOn = null, errors = [], outsideAllowed = false,
} = {}) {
  const errorOf = (key) => {
    const list = errors.filter((e) => e.key === key).map((e) => e.message);
    return list.length ? list.join(' ') : null;
  };
  const opts = { exempt, errorOf };
  const older = (day) => signedOutsideOn != null && signedOutsideOn < day;
  // Shown only for an agreement older than `day` (data-older="yes") or not ("no"). In the
  // page as sent they follow the day the server knows. A field also shows while no day is
  // known, so the form works without the script; the sentence saying the agreement is older
  // waits for the day. Each field in its own element, so the plate spaces them as the others.
  const marks = (day, yes, hidden) => html` data-before="${day}" data-older="${yes ? 'yes' : 'no'}"${hidden ? raw(' hidden') : ''}`;
  const sentence = (day, yes, key) => html`<p${marks(day, yes, yes ? !older(day) : older(day))}>${say(t, key)}</p>`;
  const datedField = (f) => html`<div${marks(f.before, true, signedOutsideOn != null && !older(f.before))}>${input(f, values, opts)}</div>`;
  return sections().map((s) => {
    const shown = s.fields.filter((f) => !f.workedOut && (outsideAllowed ? !f.before : existsFor(f, signedOutsideOn)));
    const blocks = outsideAllowed ? s.fields.filter((f) => !f.workedOut && f.before).map(datedField) : [];
    const part = s.fields.find((f) => f.when)?.when ?? null;
    const first = s.fields[0].key;
    let before = '';
    let after = '';
    if (first === 'not_in_money_total') {
      // The percentage comes first: the two decide it, and the total comes from it.
      before = html`<p class="worked-out" data-out="rest">${say(t, 'form_rest_needs_price')}</p>
        ${field({
          name: ADDED_PERCENT, id: anchorOf(ADDED_PERCENT), label: t('added_percent_label'), value: values[ADDED_PERCENT] ?? '',
          help: t('added_percent_help'), required: false, inputmode: 'decimal',
        })}`;
      after = html`<p class="worked-out" data-out="total"></p>`;
    }
    if (first === 'goods_unit') {
      before = html`<p>${say(t, 'form_pays_intro')}</p>
        ${checkbox(PAYS_GOODS, t('pays_goods_label'), values, errorOf(PAYS_GOODS))}
        ${checkbox(PAYS_SHARE, t('pays_share_label'), values, errorOf(PAYS_SHARE))}
        <div data-part="goods">`;
      after = html`</div><p class="worked-out" data-out="split"></p>`;
    }
    if (first === 'monthly_fee') {
      if (outsideAllowed) {
        const day = s.fields[0].before;
        before = html`${sentence(day, false, 'form_running_costs')}${sentence(day, true, 'form_running_costs_fee')}`;
      } else {
        before = html`<p>${say(t, shown.length ? 'form_running_costs_fee' : 'form_running_costs')}</p>`;
      }
    }
    if (shown.length === 0 && blocks.length === 0 && !before) return '';
    const wrap = first === 'goods_unit' || first === 'not_in_money_total' ? 'rest' : part;
    return setPlate(s.title, html`${before}
      ${shown.map((f) => input(f, values, opts))}
      ${blocks}
      ${after}`, wrap ? html` data-part="${wrap}"` : '');
  });
}

// The script that works the numbers out as they are typed. It only shows; the server
// decides. Without it the form works the same and the numbers show after saving.
export function termsScript() {
  // The words keep their {placeholders}; the script fills them in.
  const keep = (key, names) => t(key, Object.fromEntries(names.map((n) => [n, `{${n}}`])));
  const w = {
    needPrice: t('form_rest_needs_price'),
    rest: keep('form_rest', ['rest']),
    restNone: t('form_rest_none'),
    total: keep('form_total', ['total']),
    totalBelow: t('form_total_below'),
    left: keep('form_installments_left', ['left']),
    leftDone: t('form_installments_done'),
    split: keep('form_split', ['units', 'worth', 'share']),
    splitGoods: keep('form_split_goods', ['units', 'worth', 'left']),
    splitShare: keep('form_split_share', ['share']),
    over: keep('form_goods_over', ['units', 'worth', 'total', 'fit']),
  };
  return raw(`<script>
(() => {
  const W = ${JSON.stringify(w).replace(/</g, '\\u003c')};
  const f = document.currentScript.closest('form') || document.querySelector('form[data-terms]');
  if (!f) return;
  const v = (n) => (f.elements[n] ? f.elements[n].value.trim() : '');
  const cents = (s) => { s = s.replace(/[^0-9.,-]/g, '').replace(/,/g, ''); if (s === '') return null; const n = Number(s); return Number.isFinite(n) ? Math.round(n * 100) : null; };
  const money = (c) => (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fill = (s, o) => s.replace(/\\{(\\w+)\\}/g, (_, k) => o[k]);
  const out = (k, s) => { const e = f.querySelector('[data-out="' + k + '"]'); if (e) e.textContent = s; };
  const part = (k, on) => f.querySelectorAll('[data-part="' + k + '"]').forEach((e) => { e.hidden = !on; });
  const checked = (n) => f.elements[n] && f.elements[n].checked;
  let lastAdded = null;
  f.addEventListener('input', (e) => { if (e.target.name === 'added_percent') lastAdded = 'pct'; if (e.target.name === 'not_in_money_total') lastAdded = 'total'; });
  function run() {
    const price = cents(v('price'));
    let moneyPart = cents(v('money_part'));
    if (moneyPart === null && price !== null) moneyPart = Math.round(price * 0.2);
    let placed = 0;
    f.querySelectorAll('[data-installment]').forEach((i) => { const c = cents(i.value); if (c) placed += c; });
    out('installments-left', moneyPart === null ? '' : (placed === moneyPart ? W.leftDone : fill(W.left, { left: money(moneyPart - placed) })));
    const rest = price !== null && moneyPart !== null ? price - moneyPart : null;
    part('rest', rest === null || rest > 0);
    out('rest', rest === null ? W.needPrice : (rest <= 0 ? W.restNone : fill(W.rest, { rest: money(rest) })));
    let total = cents(v('not_in_money_total'));
    const pct = v('added_percent').replace('%', '');
    if (rest > 0 && pct !== '' && (lastAdded === 'pct' || total === null)) {
      total = rest + Math.round(rest * Number(pct) / 100);
      if (lastAdded === 'pct' && f.elements.not_in_money_total) f.elements.not_in_money_total.value = money(total);
    } else if (rest > 0 && total !== null && lastAdded === 'total' && f.elements.added_percent) {
      f.elements.added_percent.value = String(Math.round((total - rest) * 10000 / rest) / 100);
    }
    out('total', rest > 0 && total !== null ? (total < rest ? W.totalBelow : fill(W.total, { total: money(total) })) : '');
    // Until a percentage or a total is typed, the goods and the share are worked out with nothing added.
    if (rest > 0 && total === null) total = rest;
    const g = checked('pays_goods');
    const s = checked('pays_share');
    part('goods', g);
    part('share', s);
    const unitPrice = cents(v('goods_unit_price'));
    const units = /^\\d+$/.test(v('goods_units')) ? Number(v('goods_units')) : null;
    const goods = g && unitPrice && units !== null ? units * unitPrice : 0;
    let split = '';
    if (rest > 0 && total !== null && total >= rest) {
      if (goods > total) split = fill(W.over, { units, worth: money(goods), total: money(total), fit: Math.floor(total / unitPrice) });
      else if (g && s) split = fill(W.split, { units: units ?? 0, worth: money(goods), share: money(total - goods) });
      else if (g) split = fill(W.splitGoods, { units: units ?? 0, worth: money(goods), left: money(total - goods) });
      else if (s) split = fill(W.splitShare, { share: money(total) });
    }
    out('split', split);
    // The lines only an agreement signed outside before a day has, as that day is typed.
    const outside = /^\\d{4}-\\d{2}-\\d{2}$/.test(v('signed_outside_on')) ? v('signed_outside_on') : null;
    f.querySelectorAll('[data-before]').forEach((e) => {
      const older = outside !== null && outside < e.dataset.before;
      e.hidden = older !== (e.dataset.older === 'yes');
    });
  }
  f.addEventListener('input', run);
  f.addEventListener('change', run);
  run();
  const bad = f.querySelector('[aria-invalid="true"]');
  const list = document.querySelector('[data-errors]');
  if (list) list.focus();
  else if (bad) bad.focus();
})();
</script>`);
}

// ---------- showing a stored value ----------

// One value as the agreement's page shows it.
export function showValue(f, value, env) {
  if (value == null || value === '') return say(t, 'value_empty');
  switch (f.kind) {
    case 'money': return formatMoney(value, env);
    case 'percent': return t('percent_value', { percent: value });
    case 'date': return formatDate(value, env);
    case 'installments': {
      const list = typeof value === 'string' ? JSON.parse(value) : value;
      return html`<ul class="vc-terms-list">${list.map((i) => html`<li>${say(t, 'installment_value', {
        amount: formatMoney(i.amount, env), date: formatDate(i.due, env),
      })}</li>`)}</ul>`;
    }
    default: return String(value);
  }
}

// What the client pays, in one place, worked out from a version: a plate of figures,
// each with the line that says where it comes from.
const figRow = (key, label, value, cls = '') => html`<div class="vc-fig-row${cls ? ` ${cls}` : ''}" data-fig="${key}"><dt>${label}</dt><dd>${value}</dd></div>`;

// What makes up each figure sits under it as a smaller row: the units and their price,
// the share's percentage and baseline, what was added for waiting. No sentence carries a number.
export function summaryOf(row, env) {
  const m = (c) => formatMoney(c, env);
  const { rest, total, goods } = amountsOf(row);
  const rows = [];
  if (row.money_part > 0) rows.push(figRow('terms.money', t('summary_fig_money'), m(row.money_part)));
  if (row.goods_units != null) {
    rows.push(figRow('terms.goods', t('summary_fig_goods'), m(goods)));
    rows.push(figRow('terms.units', t('summary_fig_units'), t('summary_units_value', { units: row.goods_units, price: m(row.goods_unit_price) }), 'sub'));
  }
  if (row.share_cap != null && row.share_percent != null) {
    rows.push(figRow('terms.share', t('summary_fig_share'), m(row.share_cap)));
  }
  if (row.share_percent != null && (row.share_cap != null || row.share_months != null)) {
    const vars = { percent: row.share_percent, baseline: m(row.baseline ?? 0), months: row.share_months };
    rows.push(figRow('terms.rate', t('summary_fig_rate'), t(row.share_months != null ? 'summary_rate_months' : 'summary_rate_value', vars), 'sub'));
  }
  // The total is the money part plus the total not paid in money; with none stored there is no sum to show.
  if (row.price != null && total != null) {
    rows.push(figRow('terms.all', t('summary_fig_all'), m((row.money_part ?? 0) + total), 'lead'));
    if (rest > 0 && total > rest) rows.push(figRow('terms.added', t('summary_fig_added'), m(total - rest), 'sub'));
  }
  return html`<div class="vc-plates one"><div class="vc-plate" data-plate="terms"><span class="caps">${t('summary_title')}</span>
    <dl>${rows}</dl></div></div>`;
}

// The terms of one version, field by field, under the file's headings, each heading a
// two-column table. Lines an agreement doesn't have (empty and not required) are left out.
export function showTerms(row, env) {
  return [summaryOf(row, env), ...sections().map((s) => {
    const shown = s.fields.filter((f) => row[f.key] != null && row[f.key] !== '');
    if (shown.length === 0) return '';
    const line = (key, label, value) => html`<tr data-term="${key}"><th scope="row">${label}</th><td>${value}</td></tr>`;
    return html`<h3>${s.title}</h3><div class="vc-scroll"><table class="tbl vc-table vc-terms"><tbody>
      ${shown.map((f) => line(f.key, f.label, showValue(f, row[f.key], env)))}
      ${s.fields[0].key === 'not_in_money_total' && row.added_percent != null ? line('added_percent', t('added_percent_label'), t('percent_value', { percent: row.added_percent })) : ''}
    </tbody></table></div>`;
  })];
}

// What a new version changes: { key: { from, to } } -> one line per field.
export function showDiff(diff, env) {
  const fields = byKey();
  const label = (key) => (fields.get(key)?.label ?? (key === 'added_percent' ? t('added_percent_label') : key));
  const kindOf = (key) => fields.get(key) ?? (key === 'added_percent' ? { kind: 'percent' } : { kind: 'text' });
  return html`<table class="tbl vc-table" data-table="changes"><thead><tr><th scope="col">${t('change_col_what')}</th>
    <th scope="col">${t('change_col_was')}</th><th scope="col">${t('change_col_becomes')}</th></tr></thead>
    <tbody>${Object.entries(diff).map(([key, { from, to }]) => html`<tr data-change="${key}"><td>${label(key)}</td>
      <td>${showValue(kindOf(key), from, env)}</td><td class="new">${showValue(kindOf(key), to, env)}</td></tr>`)}</tbody></table>`;
}
