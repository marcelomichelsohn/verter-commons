// Must-never 3: marketplace money never passes through anyone in the middle; it goes
// straight to the seller. The optional 5% is a separate charge to the commons.
// During the alpha every test payment lands in one test account, so the seller's
// account and the commons' are that same one; what this still guards is the shape:
// the whole price as one charge, nothing taken out of it, nothing routed elsewhere.
import { GuardError } from './guard-error.js';
import { percentOf } from '../money/cents.js';

const RULE = 'must-never 3';
const FIVE_PERCENT = 5;

// The 5% a buyer may add, rounded down to the cent.
export const fivePercentOf = (price) => percentOf(price, FIVE_PERCENT, 'five percent');

//   sale  { price (cents), sellerAccount, commonsAccount }
// Returns the charges: the whole price to the seller's own account, with no fee taken
// out of it, and, if the buyer chose it, the 5% as its own charge to the commons.
export function paymentPlan(sale, { addFivePercent = false } = {}) {
  if (!Number.isSafeInteger(sale.price) || sale.price < 0) throw new TypeError('sale price must be integer cents');
  if (!sale.sellerAccount) throw new TypeError('the seller has no payment account');
  const charges = [{ to: 'seller', account: sale.sellerAccount, amount: sale.price, fee: 0 }];
  if (addFivePercent) {
    if (!sale.commonsAccount) throw new TypeError('the commons has no payment account');
    charges.push({ to: 'commons', account: sale.commonsAccount, amount: fivePercentOf(sale.price), fee: 0 });
  }
  return { sale, addFivePercent, charges };
}

// Throws if any part of the price goes anywhere but the seller's own account, if a
// fee is taken out of the seller's charge, or if anything beyond the chosen 5% is added.
export function assertStraightToSeller(plan) {
  const { sale, addFivePercent, charges } = plan;
  const toSeller = charges.filter((c) => c.to === 'seller');
  if (toSeller.length !== 1) throw new GuardError(RULE, 'the price must be one charge to the seller');
  const s = toSeller[0];
  if (s.account !== sale.sellerAccount) throw new GuardError(RULE, "the price must go to the seller's own account");
  if (s.amount !== sale.price) throw new GuardError(RULE, 'the whole price must go to the seller');
  if ((s.fee ?? 0) !== 0 || s.applicationFee || s.transferTo || s.onBehalfOf) {
    throw new GuardError(RULE, "nothing may be taken out of or routed from the seller's charge");
  }
  const others = charges.filter((c) => c !== s);
  if (others.length > (addFivePercent ? 1 : 0)) throw new GuardError(RULE, 'only the chosen 5% may be charged besides the price');
  for (const c of others) {
    if (c.to !== 'commons' || c.account !== sale.commonsAccount) throw new GuardError(RULE, 'the only extra charge is the 5% to the commons');
    if (c.amount !== fivePercentOf(sale.price) || (c.fee ?? 0) !== 0) throw new GuardError(RULE, 'the extra charge must be exactly the 5%');
  }
}
