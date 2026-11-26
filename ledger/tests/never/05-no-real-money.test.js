import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { assertTestMode } from '../../src/guards/test-mode.js';
import { freshDb } from '../helpers/db.js';
import { insert, seedAgreement } from '../helpers/fixtures.js';

// Key-shaped strings are built from parts so nothing here looks like a real key.
const testKey = (prefix) => `${prefix}_test_` + 'madeup';

describe('must-never 5: no real money during the alpha', () => {
  it('no keys at all is fine', () => {
    assertTestMode({});
  });

  it('Stripe test keys pass', () => {
    assertTestMode({
      STRIPE_SECRET_KEY: testKey('sk'),
      STRIPE_PUBLISHABLE_KEY: testKey('pk'),
      LEDGER_CURRENCY: 'BRL',
    });
  });
});

describe('a marketplace sale is paid by card', () => {
  let db, dispose, sale;
  beforeAll(async () => {
    ({ db, dispose } = await freshDb());
    const { providerId, clientId, agreementId } = await seedAgreement(db);
    const listingId = await insert(db, 'listing', {
      agreement_id: agreementId, seller_id: providerId, description: 'A jar of moonberry jam', price: 4700, units_listed: 3, units_left: 3,
    });
    sale = { listing_id: listingId, buyer_id: clientId, units: 1, price: 4700 };
  });
  afterAll(() => dispose());

  it('the database keeps a sale paid by card', async () => {
    expect(await insert(db, 'sale', { ...sale, payment_method: 'card' })).toBeGreaterThan(0);
  });

  it('and refuses any other way of paying', async () => {
    await expect(insert(db, 'sale', { ...sale, payment_method: 'crypto' })).rejects.toThrow(/paid by card/);
    await expect(db.prepare("UPDATE sale SET payment_method = 'crypto'").run()).rejects.toThrow(/paid by card/);
  });
});
