import { describe, it, expect } from 'vitest';
import { totals } from '../../src/money/totals.js';

const now = new Date('2026-11-25T12:00:00Z');
// Made-up people 1..6; two agreements.
const agreements = [
  { id: 1, provider_id: 1, client_id: 2, signed_on: '2026-09-01', goods_unit_price: 4700 },
  { id: 2, provider_id: 1, client_id: 3, signed_on: '2026-10-12', goods_unit_price: 3100 },
  { id: 3, provider_id: 4, client_id: 5, signed_on: null, goods_unit_price: 900 }, // not signed yet
];
const entries = [
  { agreement_id: 1, kind: 'money installment', amount: 56000, on_date: '2026-11-05' },
  { agreement_id: 2, kind: 'money installment', amount: 71300, on_date: '2026-11-20' },
  { agreement_id: 2, kind: 'money installment', amount: 71300, on_date: '2026-09-20' }, // older than 30 days
  { agreement_id: 1, kind: 'fee', amount: 6900, on_date: '2026-11-01' },
  { agreement_id: 1, kind: 'revenue-share payment', amount: 12000, on_date: '2026-11-15' },
  { agreement_id: 2, kind: 'revenue-share payment', amount: 8750, on_date: '2026-08-15' },
  { agreement_id: 1, kind: 'unit used', units: 2, on_date: '2026-11-10' },
  { agreement_id: 2, kind: 'unit given', units: 3, on_date: '2026-11-11' },
  { agreement_id: 1, kind: 'sale', units: 1, amount: 4700, on_date: '2026-11-12' }, // mirrors a sale below
];
const sales = [
  { seller_id: 1, buyer_id: 6, price: 4700, sold_at: '2026-11-12T10:00:00Z' },
  { seller_id: 1, buyer_id: 6, price: 9400, sold_at: '2026-11-13T10:00:00Z' }, // same pair again
  { seller_id: 2, buyer_id: 1, price: 3300, sold_at: '2026-10-01T10:00:00Z' }, // older; pair already connected
];

describe('homepage totals', () => {
  const t = totals({ agreements, entries, sales, now });

  it('sums direct payments of the last 30 days', () => {
    expect(t.directPaymentsLastMonth).toBe(56000 + 71300 + 6900);
  });

  it('sums revenue-share payments', () => {
    expect(t.revenueSharePayments).toBe(12000 + 8750);
  });

  it('values goods and services exchanged in the last 30 days without counting a sale twice', () => {
    expect(t.goodsLastMonth).toBe(2 * 4700 + 3 * 3100 + 4700 + 9400);
  });

  it('counts each pair of people once', () => {
    // 1-2, 1-3 (agreements), 1-6 (sales); 2-1 is the same pair as 1-2; 4-5 is not signed
    expect(t.connections).toBe(3);
  });

  it('returns totals only', () => {
    expect(Object.keys(t).sort()).toEqual(['connections', 'directPaymentsLastMonth', 'goodsLastMonth', 'revenueSharePayments']);
  });
});
