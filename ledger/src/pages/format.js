// How pages show and read money and dates.
// Money is integer cents everywhere; pages show and accept amounts like 1,500.00.
// Dates show the month by name (13 Nov 2026), so no reader mistakes day for month.
// A ledger is local: "today" and every day or moment a page shows are in the ledger's
// own time zone (env.LEDGER_TIMEZONE), while stored moments stay UTC ISO text.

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

// The ledger's time zone, like 'America/Sao_Paulo'. Without it the ledger can't tell
// what day it is, so this throws rather than fall back to UTC.
function zoneOf(env) {
  const zone = env?.LEDGER_TIMEZONE;
  if (!zone) throw new Error('LEDGER_TIMEZONE is not set');
  return zone;
}

const formatters = new Map();
// A moment -> { day: 'YYYY-MM-DD', time: 'HH:MM' } on the ledger's clock.
function onLedgerClock(moment, env) {
  const zone = zoneOf(env);
  if (!formatters.has(zone)) {
    formatters.set(zone, new Intl.DateTimeFormat('en-US', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }));
  }
  const date = moment instanceof Date ? moment : new Date(moment);
  if (Number.isNaN(date.getTime())) throw new TypeError('a moment must be ISO 8601 text');
  const p = Object.fromEntries(formatters.get(zone).formatToParts(date).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const showDay = (day) => {
  const m = day.match(DAY);
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
};

// '2026-11-13' -> "13 Nov 2026". A stored moment ('2026-11-13T09:00:00.000Z') shows the
// day it was on the ledger's clock, so env is needed for moments.
export function formatDate(value, env) {
  const s = String(value ?? '');
  if (DAY.test(s)) return showDay(s);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(s)) throw new TypeError('a date must start with YYYY-MM-DD');
  return showDay(onLedgerClock(s, env).day);
}

// A stored moment -> { date: "13 Nov 2026", time: "21:30" } on the ledger's clock.
export function formatMoment(value, env) {
  const { day, time } = onLedgerClock(String(value ?? ''), env);
  return { date: showDay(day), time };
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

// Today's date, 'YYYY-MM-DD', on the ledger's clock.
export const today = (env, now = new Date()) => onLedgerClock(now, env).day;
