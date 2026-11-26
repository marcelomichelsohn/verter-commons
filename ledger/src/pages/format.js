// How pages show and read money and dates.
// Money is integer cents everywhere; pages show and accept amounts like 1,500.00.
// Dates show the month by name (13 Nov 2026), so no reader mistakes day for month.

const SYMBOLS = { BRL: 'R$' };

// 150000 -> "1,500.00": the amount as a form field shows it, without the currency.
export function formatAmount(cents) {
  if (!Number.isSafeInteger(cents)) throw new TypeError('an amount must be integer cents');
  const abs = Math.abs(cents);
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${cents < 0 ? '-' : ''}${whole}.${String(abs % 100).padStart(2, '0')}`;
}

// 150000 -> "R$ 1,500.00" (the currency comes from env.LEDGER_CURRENCY).
export function formatMoney(cents, env = {}) {
  const code = env.LEDGER_CURRENCY || 'BRL';
  const amount = formatAmount(cents);
  const sign = amount.startsWith('-') ? '-' : '';
  return `${sign}${SYMBOLS[code] ?? code} ${amount.replace(/^-/, '')}`;
}

// "1,500.00", "1500", "1500.5" -> cents; anything else -> null (the page asks again).
export function parseMoney(text) {
  const s = String(text ?? '').trim();
  const m = s.match(/^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/);
  if (!m) return null;
  const cents = Number(m[1].replace(/,/g, '')) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

// The same, with an optional minus sign in front: for a figure that can be below zero.
export function parseSignedMoney(text) {
  const s = String(text ?? '').trim();
  const negative = s.startsWith('-');
  const cents = parseMoney(negative ? s.slice(1) : s);
  return cents === null ? null : (negative ? -cents : cents);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// '2026-11-13' or '2026-11-13T09:00:00.000Z' -> "13 Nov 2026" (UTC).
export function formatDate(value) {
  const m = String(value ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) throw new TypeError('a date must start with YYYY-MM-DD');
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

// What <input type="date"> sends: 'YYYY-MM-DD' for a real day, or null.
export function parseDate(text) {
  const m = String(text ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
    ? m[0] : null;
}

// '2026-11' -> "Nov 2026".
export function formatMonth(value) {
  const m = String(value ?? '').match(/^(\d{4})-(\d{2})$/);
  if (!m) throw new TypeError('a month must be YYYY-MM');
  return `${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

// What <input type="month"> sends: 'YYYY-MM', or null.
export function parseMonth(text) {
  const m = String(text ?? '').match(/^(\d{4})-(\d{2})$/);
  return m && +m[2] >= 1 && +m[2] <= 12 ? m[0] : null;
}

// Today's date, 'YYYY-MM-DD', in UTC like every moment the ledger stores.
export const today = () => new Date().toISOString().slice(0, 10);
