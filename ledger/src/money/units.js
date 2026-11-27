import { assertCents } from './cents.js';

const sumUnits = (entries, kind) => entries
  .filter((e) => e.kind === kind)
  .reduce((total, e) => {
    if (!Number.isSafeInteger(e.units) || e.units < 0) throw new TypeError('an entry that moves units needs a whole number of units');
    return total + e.units;
  }, 0);

// The one count of an agreement's units. Every page and every check reads it from here:
// the agreement's page and the payments-and-units form today; a marketplace listing must
// read it too.
//   goodsUnits  the units of the version in force
//   entries     the agreement's entries that count (liveEntries in agreements/read.js)
//   listed      units sitting in open marketplace listings, not sold yet
// left = agreed - sold - used - given - listed. A later version can lower the number of
// units below what already moved; then none are left, and `over` says by how many.
export function unitCount(goodsUnits, entries, listed = 0) {
  if (!Number.isSafeInteger(goodsUnits) || goodsUnits < 0) throw new TypeError('goods_units must be a whole number');
  if (!Number.isSafeInteger(listed) || listed < 0) throw new TypeError('listed units must be a whole number');
  const sold = sumUnits(entries, 'sale');
  const used = sumUnits(entries, 'unit used');
  const given = sumUnits(entries, 'unit given');
  const free = goodsUnits - sold - used - given - listed;
  return { agreed: goodsUnits, sold, used, given, listed, left: Math.max(0, free), over: Math.max(0, -free) };
}

// Units that can still be used, given or listed.
export const unitsLeft = (goodsUnits, entries, listed = 0) => unitCount(goodsUnits, entries, listed).left;

// An amount paid in goods or services becomes whole units at the client's unit price.
// It rounds down, and what doesn't make a whole unit stays in revenue share
// (commons/rules/defaults.md).
export function amountToUnits(amount, unitPrice) {
  assertCents(amount, 'amount');
  assertCents(unitPrice, 'unit price');
  if (amount < 0) throw new RangeError('amount must not be negative');
  if (unitPrice <= 0) throw new RangeError('unit price must be above zero');
  const units = Math.floor(amount / unitPrice);
  return { units, toRevenueShare: amount - units * unitPrice };
}
