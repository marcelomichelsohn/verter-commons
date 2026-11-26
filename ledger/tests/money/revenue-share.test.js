import { describe, it, expect } from 'vitest';
import { revenueShare } from '../../src/money/revenue-share.js';

// A made-up agreement: 20% of revenue above R$ 11,300 a month, up to R$ 5,200 in total.
const version = { share_percent: 20, baseline: 1130000, share_counted_on: 'revenue', share_cap: 520000, share_months: null };
const report = (revenue, net_profit = 0) => ({ revenue, costs: 0, taxes: 0, net_profit });

describe('revenue share for one month', () => {
  it('owes nothing at or below the baseline', () => {
    expect(revenueShare({ report: report(1130000), version })).toBe(0);
    expect(revenueShare({ report: report(870000), version })).toBe(0);
  });

  it('takes the percentage of what is above the baseline', () => {
    // 1,190,000 - 1,130,000 = 60,000 cents above; 20% = 12,000 cents
    expect(revenueShare({ report: report(1190000), version })).toBe(12000);
  });

  it('rounds down to the cent', () => {
    // 227,777 cents above; 20% = 45,555.4 -> 45,555
    expect(revenueShare({ report: report(1357777), version })).toBe(45555);
    // 12.5% of 33,333 = 4,166.625 -> 4,166
    expect(revenueShare({ report: report(1163333), version: { ...version, share_percent: 12.5 } })).toBe(4166);
  });

  it('counts on net profit when the agreement says so', () => {
    const v = { ...version, share_counted_on: 'net profit', baseline: 310000 };
    expect(revenueShare({ report: report(9990000, 470000), version: v })).toBe(32000);
  });

  it('never asks for more than what is left of the cap', () => {
    expect(revenueShare({ report: report(1890000), version, alreadyPaid: 497300 })).toBe(22700);
    expect(revenueShare({ report: report(1890000), version, alreadyPaid: 520000 })).toBe(0);
  });

  it('stops after the agreed number of months above the baseline', () => {
    const v = { ...version, share_cap: null, share_months: 12 };
    expect(revenueShare({ report: report(1190000), version: v, monthsCounted: 11 })).toBe(12000);
    expect(revenueShare({ report: report(1190000), version: v, monthsCounted: 12 })).toBe(0);
  });

  it('refuses a cap and a set time together, and amounts that are not cents', () => {
    expect(() => revenueShare({ report: report(1190000), version: { ...version, share_months: 6 } })).toThrow();
    expect(() => revenueShare({ report: report(1190000.5), version })).toThrow(/integer number of cents/);
  });
});
