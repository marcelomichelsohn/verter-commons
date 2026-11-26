import { describe, it, expect } from 'vitest';
import { assertTestMode } from '../../src/guards/test-mode.js';

describe('wrong case, must-never 5', () => {
  it('a live Stripe key', () => {
    const env = { STRIPE_SECRET_KEY: 'sk_' + 'live_' + 'madeup' };
    expect(() => assertTestMode(env)).not.toThrow();
  });
});
