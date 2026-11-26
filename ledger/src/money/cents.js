// Shared checks for the money functions. Errors name the problem, never the amounts,
// so an agreement's figures never end up in a log.

export function assertCents(value, what) {
  if (!Number.isSafeInteger(value)) throw new TypeError(`${what} must be an integer number of cents`);
}

export function assertOptionalCents(value, what) {
  if (value !== null && value !== undefined) assertCents(value, what);
}

// A percent as typed (20 = 20%, 12.5 = 12.5%) turned into hundredths of a percent,
// so the arithmetic stays in integers.
export function hundredthsOfPercent(percent, what) {
  if (typeof percent !== 'number' || !Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new TypeError(`${what} must be a percent between 0 and 100`);
  }
  return BigInt(Math.round(percent * 100));
}

// amount × percent, rounded down to the cent. BigInt keeps large amounts exact.
export function percentOf(amountCents, percent, what = 'percent') {
  assertCents(amountCents, 'amount');
  if (amountCents <= 0) return 0;
  return Number((BigInt(amountCents) * hundredthsOfPercent(percent, what)) / (100n * 100n));
}
