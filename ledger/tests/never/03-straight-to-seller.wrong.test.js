import { describe, it, expect } from 'vitest';
import { paymentPlan, assertStraightToSeller } from '../../src/guards/straight-to-seller.js';

describe('wrong case, must-never 3', () => {
  it('a plan that takes a fee out of the seller charge', () => {
    const plan = paymentPlan({ price: 9400, sellerAccount: 'acct_madeup_seller', commonsAccount: 'acct_madeup_commons' });
    plan.charges[0].fee = 470;
    expect(() => assertStraightToSeller(plan)).not.toThrow();
  });
});
