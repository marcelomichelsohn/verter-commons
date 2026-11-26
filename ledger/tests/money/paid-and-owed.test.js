// The paid-and-owed block and each month's share, against figures worked out by hand.
// Made-up amounts, in cents.
import { describe, it, expect } from 'vitest';
import { paidAndOwed, sharesByMonth, dueDay } from '../../src/money/paid-and-owed.js';

const VERSION = {
  money_part: 168000,
  money_installments: JSON.stringify([
    { amount: 56000, due: '2026-12-05' }, { amount: 56000, due: '2027-01-05' }, { amount: 56000, due: '2027-02-05' },
  ]),
  share_percent: 20,
  share_counted_on: 'revenue',
  baseline: 1130000,
  share_cap: 520000,
  share_months: null,
  share_pay_day: 15,
  goods_unit: 'a jar of moonberry jam',
  goods_units: 66,
  goods_unit_price: 4700,
};

const report = (period, revenue, netProfit = 0) => ({ period, revenue, costs: 0, taxes: 0, net_profit: netProfit });

describe('paid so far and still owed', () => {
  const entries = [
    { kind: 'money installment', amount: 56000, on_date: '2026-12-05' },
    { kind: 'money installment', amount: 30000, on_date: '2027-01-06' },
    { kind: 'revenue-share payment', amount: 47000, on_date: '2026-11-15' },
    { kind: 'unit used', units: 3, on_date: '2026-12-01' },
    { kind: 'unit given', units: 2, on_date: '2026-12-02' },
    { kind: 'sale', units: 4, on_date: '2026-12-03' },
    { kind: 'fee', amount: 6900, on_date: '2026-12-31' },
    { kind: 'fee', amount: 6900, on_date: '2027-01-31' },
  ];

  it('the money part: paid, left, and which installments the entries cover', () => {
    const { money } = paidAndOwed({ version: VERSION, entries });
    // 56,000 + 30,000 paid; 168,000 - 86,000 left. The first installment is covered
    // (56,000 <= 86,000), the second is not (112,000 > 86,000).
    expect(money).toEqual({
      part: 168000, paid: 86000, left: 82000,
      installments: [
        { amount: 56000, due: '2026-12-05', covered: true },
        { amount: 56000, due: '2027-01-05', covered: false },
        { amount: 56000, due: '2027-02-05', covered: false },
      ],
    });
  });

  it('the revenue share up to an amount, the goods and the fees', () => {
    const p = paidAndOwed({ version: VERSION, entries });
    expect(p.share).toEqual({ paid: 47000, cap: 520000, left: 473000 });
    // 66 - 3 - 2 - 4 = 57 left.
    expect(p.goods).toEqual({ unit: 'a jar of moonberry jam', agreed: 66, used: 3, given: 2, sold: 4, listed: 0, left: 57 });
    // 10 of them sitting in open listings leave 47.
    expect(paidAndOwed({ version: VERSION, entries, listed: 10 }).goods.left).toBe(47);
    expect(p.fees).toEqual({ paid: 13800 });
  });

  it('the revenue share for a set number of months counts the months above the baseline', () => {
    const version = { ...VERSION, share_cap: null, share_months: 12 };
    const reports = [report('2026-10', 1330000), report('2026-11', 1130000), report('2026-12', 1200000)];
    expect(paidAndOwed({ version, entries: [], reports }).share).toEqual({ paid: 0, months: 12, counted: 2, left: 10 });
  });

  it('no share and no goods leave those parts out', () => {
    const version = { ...VERSION, share_percent: null, baseline: null, share_cap: null, goods_units: null, goods_unit: null, goods_unit_price: null };
    const p = paidAndOwed({ version, entries: [] });
    expect([p.share, p.goods]).toEqual([null, null]);
  });
});

describe('the share of each month', () => {
  it('above the baseline: the share and the day it is due', () => {
    // (1,330,000 - 1,130,000) x 20% = 40,000, due on the 15th of the next month.
    expect(sharesByMonth({ version: VERSION, reports: [report('2026-10', 1330000)], entries: [] })).toEqual([
      { period: '2026-10', figure: 1330000, baseline: 1130000, share: 40000, above: true, due: '2026-11-15' },
    ]);
  });

  it('at or below the baseline: nothing is due', () => {
    const [at, below] = sharesByMonth({ version: VERSION, reports: [report('2026-10', 1130000), report('2026-11', 900000)], entries: [] });
    expect([at.share, at.due, at.above, below.share]).toEqual([0, null, false, 0]);
  });

  it('the cap holds across months, unpaid earlier shares included', () => {
    const version = { ...VERSION, share_cap: 47000 };
    const reports = [report('2026-10', 1330000), report('2026-11', 1330000), report('2026-12', 1330000)];
    // 40,000, then what is left of the cap (7,000), then nothing.
    expect(sharesByMonth({ version, reports, entries: [] }).map((s) => s.share)).toEqual([40000, 7000, 0]);
  });

  it('a payment above the minimum counts against the cap', () => {
    const version = { ...VERSION, share_cap: 47000 };
    const reports = [report('2026-10', 1330000), report('2026-11', 1330000)];
    const entries = [{ kind: 'revenue-share payment', amount: 43000, on_date: '2026-11-15' }];
    // November: 47,000 - 43,000 paid = 4,000.
    expect(sharesByMonth({ version, reports, entries }).map((s) => s.share)).toEqual([40000, 4000]);
  });

  it('a set number of months counts only months above the baseline', () => {
    const version = { ...VERSION, share_cap: null, share_months: 2 };
    const reports = [report('2026-10', 1330000), report('2026-11', 900000), report('2026-12', 1330000), report('2027-01', 1330000)];
    expect(sharesByMonth({ version, reports, entries: [] }).map((s) => s.share)).toEqual([40000, 0, 40000, 0]);
  });

  it('on net profit, when the agreement says so', () => {
    const version = { ...VERSION, share_counted_on: 'net profit' };
    // (1,240,000 - 1,130,000) x 20% = 22,000; the revenue doesn't count.
    const [s] = sharesByMonth({ version, reports: [report('2026-10', 9900000, 1240000)], entries: [] });
    expect([s.figure, s.share]).toEqual([1240000, 22000]);
  });

  it('the day due moves to the last day of a shorter month', () => {
    expect(dueDay('2027-01', 31)).toBe('2027-02-28');
    expect(dueDay('2026-12', 15)).toBe('2027-01-15');
  });
});
