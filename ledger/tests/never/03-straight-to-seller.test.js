import { describe, it, expect } from 'vitest';
import { paymentPlan, assertStraightToSeller } from '../../src/guards/straight-to-seller.js';

const sale = { price: 9400, sellerAccount: 'acct_madeup_seller', commonsAccount: 'acct_madeup_commons' };

describe('must-never 3: marketplace money goes straight to the seller', () => {
  it('without the 5%, one charge: the whole price to the seller', () => {
    const plan = paymentPlan(sale);
    assertStraightToSeller(plan);
    expect(plan.charges).toEqual([{ to: 'seller', account: 'acct_madeup_seller', amount: 9400, fee: 0 }]);
  });

  it('with the 5%, a separate charge to the commons; the seller still gets the whole price', () => {
    const plan = paymentPlan(sale, { addFivePercent: true });
    assertStraightToSeller(plan);
    expect(plan.charges[0].amount).toBe(9400);
    expect(plan.charges[1]).toEqual({ to: 'commons', account: 'acct_madeup_commons', amount: 470, fee: 0 });
  });

  it('rounds the 5% down to the cent', () => {
    expect(paymentPlan({ ...sale, price: 4699 }, { addFivePercent: true }).charges[1].amount).toBe(234);
  });
});
