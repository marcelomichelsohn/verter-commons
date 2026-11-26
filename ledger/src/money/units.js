import { assertCents } from './cents.js';

const MOVES = new Set(['sale', 'unit used', 'unit given']);

// Units the provider still holds: the number fixed at the start, minus every unit
// sold, used or given. Entries of other kinds don't touch units.
export function unitsLeft(goodsUnits, entries) {
  if (!Number.isSafeInteger(goodsUnits) || goodsUnits < 0) throw new TypeError('goods_units must be a whole number');
  let left = goodsUnits;
  for (const e of entries) {
    if (!MOVES.has(e.kind)) continue;
    if (!Number.isSafeInteger(e.units) || e.units < 0) throw new TypeError('an entry that moves units needs a whole number of units');
    left -= e.units;
  }
  if (left < 0) throw new RangeError('more units moved than the agreement holds');
  return left;
}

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
