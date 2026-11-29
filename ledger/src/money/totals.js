import { assertCents } from './cents.js';

const DAY_MS = 24 * 60 * 60 * 1000;
// "The last month" is the 30 days up to now, so the homepage never drops to zero on the 1st.
export const LAST_MONTH_DAYS = 30;

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// A plain day (an entry's on_date) is a day on the ledger's own calendar, so when the
// ledger's today is known it is compared by day: a ledger ahead of UTC reaches its today
// hours before UTC does. A stored moment (a sale's sold_at) is compared by time.
function within(dateText, now, today) {
  if (today && DAY_ONLY.test(dateText)) {
    const start = new Date(Date.parse(today) - LAST_MONTH_DAYS * DAY_MS).toISOString().slice(0, 10);
    return dateText <= today && dateText > start;
  }
  const t = Date.parse(dateText);
  if (Number.isNaN(t)) throw new TypeError('a date in the totals could not be read');
  return t <= now.getTime() && t > now.getTime() - LAST_MONTH_DAYS * DAY_MS;
}

const pair = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);

// The homepage totals. Only sums and a count come out: never a per-agreement figure.
//
//   agreements  [{ id, provider_id, client_id, signed_on, goods_unit_price }]
//   entries     [{ agreement_id, kind, amount, units, on_date }]
//   sales       [{ seller_id, buyer_id, price, sold_at }]  (marketplace sales)
//   today       the ledger's today ('YYYY-MM-DD', format.js's today(env)); entries' days
//               are counted against it
//
// Goods and services exchanged = marketplace sales + units the provider used or gave,
// valued at the client's unit price. 'sale' entries mirror marketplace sales, so they
// are not counted twice. Connections = distinct pairs of people who made an agreement
// or a sale with each other.
export function totals({ agreements, entries, sales, now = new Date(), today }) {
  const unitPrice = new Map(agreements.map((a) => [a.id, a.goods_unit_price]));
  let directPaymentsLastMonth = 0;
  let revenueSharePayments = 0;
  let goodsLastMonth = 0;

  for (const e of entries) {
    if (e.kind === 'money installment' || e.kind === 'fee') {
      assertCents(e.amount, 'entry amount');
      if (within(e.on_date, now, today)) directPaymentsLastMonth += e.amount;
    } else if (e.kind === 'revenue-share payment') {
      assertCents(e.amount, 'entry amount');
      revenueSharePayments += e.amount;
    } else if (e.kind === 'unit used' || e.kind === 'unit given') {
      if (within(e.on_date, now, today)) {
        const price = unitPrice.get(e.agreement_id);
        assertCents(price, 'unit price');
        goodsLastMonth += e.units * price;
      }
    }
  }
  for (const s of sales) {
    assertCents(s.price, 'sale price');
    if (within(s.sold_at, now)) goodsLastMonth += s.price;
  }

  const pairs = new Set();
  for (const a of agreements) if (a.signed_on) pairs.add(pair(a.provider_id, a.client_id));
  for (const s of sales) pairs.add(pair(s.seller_id, s.buyer_id));

  return { directPaymentsLastMonth, revenueSharePayments, goodsLastMonth, connections: pairs.size };
}
