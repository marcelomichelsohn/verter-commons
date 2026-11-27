// Wrong case for must-never 3 in the marketplace as it runs during the alpha, where the
// seller's account and the commons' are the one test account: the 5% taken out of the
// price, so the seller's charge is no longer the whole price.
import { describe, it, expect } from 'vitest';
import { paymentPlan, assertStraightToSeller, fivePercentOf } from '../../src/guards/straight-to-seller.js';

describe('wrong case, must-never 3 in the marketplace', () => {
  it('a sale whose 5% is taken out of the price instead of charged on its own', () => {
    const ONE = 'the one test account';
    const plan = paymentPlan({ price: 4000, sellerAccount: ONE, commonsAccount: ONE }, { addFivePercent: true });
    plan.charges[0].amount = 4000 - fivePercentOf(4000);
    expect(() => assertStraightToSeller(plan)).not.toThrow();
  });
});
