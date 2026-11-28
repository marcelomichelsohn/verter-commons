// Must-never 2: the public homepage never shows a last name, an amount from a single
// agreement, or a specific good or service: only first names, each person's role, connections
// and totals.
import { GuardError } from './guard-error.js';

const RULE = 'must-never 2';
const VERSION_MONEY = ['price', 'money_part', 'baseline', 'share_cap', 'goods_unit_price', 'monthly_fee'];
const REPORT_MONEY = ['revenue', 'costs', 'taxes', 'net_profit'];

function collect(payload, numbers, strings) {
  if (payload == null) return;
  if (typeof payload === 'number') numbers.push(payload);
  else if (typeof payload === 'string') strings.push(payload);
  else if (Array.isArray(payload)) payload.forEach((p) => collect(p, numbers, strings));
  else if (typeof payload === 'object') {
    for (const [k, v] of Object.entries(payload)) { strings.push(k); collect(v, numbers, strings); }
  }
}

// Every amount a string could be showing, in cents: "1.234,56", "1,234.56", "1234".
function amountsInText(text) {
  const out = [];
  for (const token of text.match(/\d[\d.,]*\d|\d/g) ?? []) {
    const br = token.match(/^(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{2}))?$/);
    if (br) out.push(Number(br[1].replace(/\./g, '')) * 100 + Number(br[2] ?? 0));
    const us = token.match(/^(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d{2}))?$/);
    if (us) out.push(Number(us[1].replace(/,/g, '')) * 100 + Number(us[2] ?? 0));
    out.push(Number(token.replace(/[.,]/g, '')));
  }
  return out;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Throws if a homepage payload (an object, or the rendered HTML) carries a stored
// last name, an amount that belongs to one agreement's versions, entries or reports,
// or the text of a good or service.
//
// A total is not an agreement's amount, even when one agreement is all that feeds it:
// the rule is about what the page shows as belonging to an agreement, not about what
// someone could work out. So numbers under the payload's `totals` key are not compared;
// every other number, and every number written in text, is.
export async function assertPublicSafe(payload, db) {
  const numbers = [];
  const strings = [];
  if (payload && typeof payload === 'object' && !Array.isArray(payload) && 'totals' in payload) {
    const { totals, ...rest } = payload;
    collect(rest, numbers, strings);
    collect(totals, [], strings);
  } else {
    collect(payload, numbers, strings);
  }
  const text = strings.join('\n');

  const { results: people } = await db.prepare(
    "SELECT DISTINCT last_name FROM person WHERE last_name IS NOT NULL AND trim(last_name) <> ''",
  ).all();
  for (const { last_name } of people) {
    if (new RegExp(`(^|[^\\p{L}])${escapeRe(last_name.trim())}($|[^\\p{L}])`, 'iu').test(text)) {
      throw new GuardError(RULE, 'a last name is on the public page');
    }
  }

  const forbidden = new Set();
  const add = (v) => { if (Number.isSafeInteger(v) && v > 0) forbidden.add(v); };
  const { results: versions } = await db.prepare(
    `SELECT ${VERSION_MONEY.join(', ')}, money_installments, goods_unit FROM agreement_version`,
  ).all();
  for (const v of versions) {
    VERSION_MONEY.forEach((k) => add(v[k]));
    if (v.money_installments) {
      try { JSON.parse(v.money_installments).forEach((i) => add(i.amount)); } catch { /* the column CHECK keeps it JSON */ }
    }
    const unit = v.goods_unit?.trim();
    if (unit && text.toLowerCase().includes(unit.toLowerCase())) {
      throw new GuardError(RULE, 'a specific good or service is on the public page');
    }
  }
  const { results: entries } = await db.prepare('SELECT amount FROM entry WHERE amount IS NOT NULL').all();
  entries.forEach((e) => add(e.amount));
  const { results: reports } = await db.prepare(`SELECT ${REPORT_MONEY.join(', ')} FROM report`).all();
  reports.forEach((r) => REPORT_MONEY.forEach((k) => add(r[k])));

  // Numbers in the payload are taken as cents; numbers in text as whole currency or cents.
  const shown = [...numbers.flatMap((n) => [n, Math.round(n * 100)]), ...amountsInText(text)];
  if (shown.some((n) => forbidden.has(n))) {
    throw new GuardError(RULE, 'an amount from a single agreement is on the public page');
  }
}
