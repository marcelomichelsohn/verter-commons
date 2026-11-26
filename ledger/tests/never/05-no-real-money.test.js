import { describe, it } from 'vitest';
import { assertTestMode } from '../../src/guards/test-mode.js';

// Key-shaped strings are built from parts so nothing here looks like a real key.
const testKey = (prefix) => `${prefix}_test_` + 'madeup';

describe('must-never 5: no real money during the alpha', () => {
  it('no keys at all is fine', () => {
    assertTestMode({});
  });

  it('Stripe test keys and the Base Sepolia test network pass', () => {
    assertTestMode({
      STRIPE_SECRET_KEY: testKey('sk'),
      STRIPE_PUBLISHABLE_KEY: testKey('pk'),
      CHAIN_ID: '84532',
      CHAIN_RPC_URL: 'https://sepolia.base.org',
      LEDGER_CURRENCY: 'BRL',
    });
  });
});
