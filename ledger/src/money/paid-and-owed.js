// What has been paid and what is still owed on one agreement, worked out from the
// version in force, its entries and its reports. Pure: no database, no pages, so both
// people's pages run the same arithmetic on the same records and see the same numbers.
import { assertCents } from './cents.js';
import { revenueShare } from './revenue-share.js';

const sumOf = (entries, kind, field) => entries
  .filter((e) => e.kind === kind)
  .reduce((total, e) => total + e[field], 0);

export const hasRevenueShare = (version) => version.share_percent != null && version.baseline != null;
export const hasGoods = (version) => version.goods_units != null;

const installmentsOf = (version) => {
  const list = typeof version.money_installments === 'string'
    ? JSON.parse(version.money_installments) : (version.money_installments ?? []);
  return [...list].sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
};

// The figure the share is worked out on, for one report.
export const shareFigure = (version, report) => (
  (version.share_counted_on ?? 'revenue') === 'net profit' ? report.net_profit : report.revenue);

// The day a month's share is due: the agreement's pay day in the following month,
// moved back to that month's last day when the month is shorter (the 31st in a
// 30-day month is the 30th).
export function dueDay(period, payDay) {
  const m = String(period).match(/^(\d{4})-(\d{2})$/);
  if (!m || !Number.isSafeInteger(payDay) || payDay < 1 || payDay > 31) throw new TypeError('dueDay needs YYYY-MM and a day from 1 to 31');
  const year = +m[1] + (m[2] === '12' ? 1 : 0);
  const month = m[2] === '12' ? 1 : +m[2] + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(payDay, lastDay);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// The first day of the month after a period: payments dated before it can't be the
// payment of that period's own share, which is due the month after.
const startOfNextMonth = (period) => dueDay(period, 1);

// The share of each reported month, oldest first.
//   version  the version in force (with a revenue share)
//   reports  [{ period: 'YYYY-MM', revenue, costs, taxes, net_profit }]
//   entries  the agreement's entries (revenue-share payments count against the cap)
// Returns [{ period, figure, baseline, share, above, due }], where due is null when
// nothing is due for that month, or when the agreement sets no pay day (one signed
// before that line existed).
//
// What counts as already paid for a month: the shares worked out for the months before
// it, or, when the client paid more than those, the revenue-share payments made before
// the month ended. That keeps the cap across months even while earlier shares are
// unpaid, and lets a payment above the minimum count against it.
export function sharesByMonth({ version, reports, entries }) {
  if (!hasRevenueShare(version)) return [];
  const payments = entries.filter((e) => e.kind === 'revenue-share payment');
  const ordered = [...reports].sort((a, b) => (a.period < b.period ? -1 : 1));
  let earlierShares = 0;
  let monthsCounted = 0;
  return ordered.map((report) => {
    const figure = shareFigure(version, report);
    const before = startOfNextMonth(report.period);
    const paidBefore = payments.filter((p) => p.on_date < before).reduce((t, p) => t + p.amount, 0);
    const share = revenueShare({
      report, version, alreadyPaid: Math.max(earlierShares, paidBefore), monthsCounted,
    });
    const above = figure > version.baseline;
    earlierShares += share;
    if (above) monthsCounted += 1;
    return {
      period: report.period,
      figure,
      baseline: version.baseline,
      share,
      above,
      due: share > 0 && version.share_pay_day != null ? dueDay(report.period, version.share_pay_day) : null,
    };
  });
}

// The block at the top of the agreement's page.
//   version  the version in force
//   entries  [{ kind, amount, units, on_date }]
//   reports  as for sharesByMonth (needed to count the months above the baseline)
export function paidAndOwed({ version, entries, reports = [] }) {
  for (const e of entries) {
    if (e.amount != null) assertCents(e.amount, 'entry amount');
  }

  const part = version.money_part ?? 0;
  const paid = sumOf(entries, 'money installment', 'amount');
  let covered = 0;
  const installments = installmentsOf(version).map((i) => {
    covered += i.amount;
    return { amount: i.amount, due: i.due, covered: paid >= covered };
  });
  const money = { part, paid, left: Math.max(0, part - paid), installments };

  let share = null;
  if (hasRevenueShare(version)) {
    const sharePaid = sumOf(entries, 'revenue-share payment', 'amount');
    if (version.share_cap != null) {
      share = { paid: sharePaid, cap: version.share_cap, left: Math.max(0, version.share_cap - sharePaid) };
    } else {
      const counted = Math.min(
        version.share_months ?? 0,
        reports.filter((r) => shareFigure(version, r) > version.baseline).length,
      );
      share = { paid: sharePaid, months: version.share_months, counted, left: Math.max(0, (version.share_months ?? 0) - counted) };
    }
  }

  let goods = null;
  if (hasGoods(version)) {
    const used = sumOf(entries, 'unit used', 'units');
    const given = sumOf(entries, 'unit given', 'units');
    const sold = sumOf(entries, 'sale', 'units');
    // A later version can lower the number of units below what already moved; the page
    // then shows none left rather than a negative count.
    const left = Math.max(0, version.goods_units - used - given - sold);
    goods = { unit: version.goods_unit, agreed: version.goods_units, used, given, sold, left };
  }

  return { money, share, goods, fees: { paid: sumOf(entries, 'fee', 'amount') } };
}
