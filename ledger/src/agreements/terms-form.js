// The agreement's terms as a form: built from the fields of
// commons/rules/each-agreement-decides.md (through fields()), grouped under the file's
// headings in the file's order, prefilled from commons/rules/defaults.md, and read back
// into a version row with the hard lines checked (commons/rules/hard-lines.md).
import { versionFields, defaults, defaultSince, words } from '../commons.js';
import { html, say } from '../pages/html.js';
import { field } from '../pages/form.js';
import {
  formatAmount, formatMoney, formatDate, parseMoney, parseDate,
} from '../pages/format.js';
import { percentOf } from '../money/cents.js';

const t = words('agreements');

// Blank installment lines shown below the ones already filled.
const SPARE_INSTALLMENT_LINES = 3;
const MIN_INSTALLMENT_LINES = 12;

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

// ---------- an agreement signed before a rule existed ----------
// An agreement is kept as it was signed. For one signed outside the system on a day, a
// requirement that comes from a field dated later than that day doesn't apply (the field
// is optional for it, and so is its hard-line check), and a default dated later isn't
// filled in. The dates are the files' own "in force since". An agreement signed in the
// system is signed today, so every rule applies to it.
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

// ---------- the form ----------

function helpFor(f) {
  const parts = [];
  if (f.help) parts.push(f.help);
  if (f.example) parts.push(t('field_example', { example: f.example }));
  const d = defaults()[f.key];
  if (d && typeof d === 'object') parts.push(t('default_percent_of', { percent: d.percent, field: labelOf(d.of) }));
  return parts.join(' ');
}

// exempt: the keys an older agreement doesn't need (laterThan().required).
const isOptional = (f, exempt) => f.optional || exempt.has(f.key);

function labelFor(f, exempt) {
  return isOptional(f, exempt) ? t('optional_label', { label: f.label }) : f.label;
}

function installmentsInput(f, values, exempt) {
  const filled = Object.keys(values).filter((k) => k.startsWith(`${f.key}_amount_`)).length;
  const lines = Math.max(MIN_INSTALLMENT_LINES, filled + SPARE_INSTALLMENT_LINES);
  const rows = [];
  for (let i = 0; i < lines; i += 1) {
    const [a, d] = installmentInputs(f.key, i);
    rows.push(html`<li>
      <label>${t('installment_amount_label')} <input type="text" name="${a}" value="${values[a] ?? ''}" inputmode="decimal"></label>
      <label>${t('installment_due_label')} <input type="date" name="${d}" value="${values[d] ?? ''}"></label></li>`);
  }
  return html`<fieldset><legend>${labelFor(f, exempt)}</legend>
    <small>${helpFor(f)} ${t('installments_help')}</small>
    <ol>${rows}</ol></fieldset>`;
}

function input(f, values, exempt) {
  const common = {
    name: f.key, label: labelFor(f, exempt), value: values[f.key] ?? '', help: helpFor(f), required: !isOptional(f, exempt),
  };
  switch (f.kind) {
    case 'installments': return installmentsInput(f, values, exempt);
    case 'text': return field({ ...common, type: 'textarea' });
    case 'date': return field({ ...common, type: 'date' });
    case 'choice': return field({
      ...common, type: 'radio', required: false, options: f.choices.map((c) => ({ value: c, label: c })),
    });
    // The money part may be left empty for its default, so the browser doesn't insist.
    case 'money': return field({ ...common, required: common.required && !(typeof defaults()[f.key] === 'object') });
    default: return field(common);
  }
}

// The fieldsets of the terms, one per heading. exempt: the keys an older agreement
// doesn't need, shown as optional.
export function termsInputs(values, { exempt = new Set() } = {}) {
  return sections().map((s) => html`<fieldset><legend>${s.title}</legend>
    ${s.fields.map((f) => html`<p>${input(f, values, exempt)}</p>`)}
  </fieldset>`);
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

const SHARE_KEYS = ['share_percent', 'share_counted_on', 'baseline', 'share_cap', 'share_months', 'share_pay_day'];
const GOODS_KEYS = ['goods_unit', 'goods_units', 'goods_unit_price'];

// Whether the person filled in a revenue share. The percentage and what it is
// calculated on come prefilled from the defaults, so they alone don't make one: a
// share is there when a line without a default is filled, or the percentage was
// changed from its default.
function wantsRevenueShare(row) {
  const d = defaults();
  if (['baseline', 'share_cap', 'share_months', 'share_pay_day'].some((k) => row[k] != null)) return true;
  return row.share_percent != null && row.share_percent !== d.share_percent;
}

// The posted form -> { row, errors }. row holds one value per version field, ready to
// store: integer cents, numbers, 'YYYY-MM-DD', installments as an array, null for empty.
//   signedOutsideOn  for an agreement signed outside the system: the rules dated after
//                    that day don't apply to it (see laterThan)
export function readTerms(form, { signedOutsideOn = null } = {}) {
  const later = laterThan(signedOutsideOn);
  // Whether the requirement that comes from this field applies to this agreement.
  const applies = (key) => !later.required.has(key);
  const missingLabels = (row, keys) => keys.filter((k) => applies(k) && row[k] == null).map(labelOf).join(', ');
  const row = {};
  const errors = [];
  const unreadable = new Set();
  for (const f of versionFields()) {
    const r = f.kind === 'installments' ? readInstallments(f, form) : readOne(f, form[f.key]);
    if (r.error) { errors.push(r.error); unreadable.add(f.key); }
    row[f.key] = r.error ? null : r.value;
  }

  // The money part's default is a percent of the price.
  const d = defaults();
  for (const [key, value] of Object.entries(d)) {
    if (typeof value === 'object' && row[key] == null && !unreadable.has(key) && row[value.of] != null && !later.defaults.has(key)) {
      row[key] = percentOf(row[value.of], value.percent);
    }
  }

  // Required fields: every field the file doesn't mark optional.
  for (const f of versionFields()) {
    if (f.optional || !applies(f.key) || row[f.key] != null || unreadable.has(f.key)) continue;
    errors.push(f.kind === 'installments' ? t('error_installments_missing') : t('error_required', { label: f.label }));
  }

  // Some part of the price is always money (hard-lines.md; the rule is the money part's,
  // so it carries that field's date), never more than the price.
  if (applies('money_part') && row.money_part != null && row.money_part <= 0) errors.push(t('error_money_part_zero'));
  if (row.money_part != null && row.price != null && row.money_part > row.price) errors.push(t('error_money_part_over_price'));

  // The installments add up to the money part.
  if (row.money_installments && row.money_part != null) {
    const sum = row.money_installments.reduce((total, i) => total + i.amount, 0);
    if (sum !== row.money_part) {
      errors.push(t('error_installments_sum', { sum: formatAmount(sum), part: formatAmount(row.money_part) }));
    }
  }

  // A revenue share comes with all of its lines, and runs up to an amount or for a
  // set time, never both.
  if (wantsRevenueShare(row)) {
    const missing = missingLabels(row, ['share_percent', 'share_counted_on', 'baseline', 'share_pay_day', 'report_day']);
    if (missing) errors.push(t('error_share_missing', { missing }));
    if (applies('share_percent') && row.share_percent === 0) errors.push(t('error_share_percent_zero'));
    if (row.share_cap != null && row.share_months != null) errors.push(t('error_share_both'));
    else if (applies('share_cap') && applies('share_months') && row.share_cap == null && row.share_months == null) {
      errors.push(t('error_share_cap_or_months'));
    }
  } else {
    for (const k of SHARE_KEYS) row[k] = null;
  }

  // Goods or services: the unit, how many and the unit price come together.
  if (GOODS_KEYS.some((k) => row[k] != null)) {
    const missing = missingLabels(row, GOODS_KEYS);
    if (missing) errors.push(t('error_goods_together', { missing }));
    if (applies('goods_unit_price') && row.goods_unit_price === 0) errors.push(t('error_unit_price_zero'));
  }

  return { row, errors: [...new Set(errors)] };
}

// A version row as the database stores it (installments as JSON text).
export function rowForStorage(row) {
  const out = {};
  for (const f of versionFields()) {
    const v = row[f.key];
    out[f.key] = f.kind === 'installments' && v != null ? JSON.stringify(v) : v;
  }
  return out;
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
      return html`<ul>${list.map((i) => html`<li>${say(t, 'installment_value', {
        amount: formatMoney(i.amount, env), date: formatDate(i.due, env),
      })}</li>`)}</ul>`;
    }
    default: return String(value);
  }
}

// The terms of one version, field by field, under the file's headings.
export function showTerms(row, env) {
  return sections().map((s) => html`<h3>${s.title}</h3><dl>
    ${s.fields.map((f) => html`<dt>${f.label}</dt><dd>${showValue(f, row[f.key], env)}</dd>`)}
  </dl>`);
}

// What a new version changes: { key: { from, to } } -> one line per field.
export function showDiff(diff, env) {
  const fields = byKey();
  return html`<ul>${Object.entries(diff).map(([key, { from, to }]) => {
    const f = fields.get(key);
    return html`<li>${say(t, 'change_line', {
      label: f ? f.label : key, from: showValue(f ?? { kind: 'text' }, from, env), to: showValue(f ?? { kind: 'text' }, to, env),
    })}</li>`;
  })}</ul>`;
}
