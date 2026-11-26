import { assertCents, assertOptionalCents, percentOf } from './cents.js';

// The minimum revenue share owed for one month (the client may always pay more).
//
//   report   one month's report: { revenue, costs, taxes, net_profit } in cents
//   version  the version in force: { share_percent, baseline, share_counted_on,
//            share_cap?, share_months? }
//   alreadyPaid     revenue share already paid, in cents (counts against share_cap)
//   monthsCounted   months above the baseline already counted (against share_months)
//
// Rounding: the share is rounded DOWN to the cent, so the client is never asked for a
// fraction of a cent more than the agreed percentage gives.
export function revenueShare({ report, version, alreadyPaid = 0, monthsCounted = 0 }) {
  const on = version.share_counted_on ?? 'revenue';
  if (on !== 'revenue' && on !== 'net profit') throw new TypeError('share_counted_on must be revenue or net profit');
  const figure = on === 'net profit' ? report.net_profit : report.revenue;
  assertCents(figure, `report ${on}`);
  assertCents(version.baseline, 'baseline');
  assertOptionalCents(version.share_cap, 'share_cap');
  assertCents(alreadyPaid, 'alreadyPaid');
  const hasCap = version.share_cap !== null && version.share_cap !== undefined;
  const hasMonths = version.share_months !== null && version.share_months !== undefined;
  if (hasCap && hasMonths) throw new TypeError('an agreement runs the share up to an amount or for a set time, not both');

  // At or below the baseline, nothing is owed.
  const above = figure - version.baseline;
  if (above <= 0) return 0;

  if (hasMonths) {
    if (!Number.isSafeInteger(version.share_months) || !Number.isSafeInteger(monthsCounted)) {
      throw new TypeError('share_months and monthsCounted must be whole numbers');
    }
    if (monthsCounted >= version.share_months) return 0;
  }

  let owed = percentOf(above, version.share_percent, 'share_percent');
  if (hasCap) owed = Math.min(owed, Math.max(0, version.share_cap - alreadyPaid));
  return owed;
}
