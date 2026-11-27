// Wrong case for must-never 5 in the marketplace: a correctly signed confirmation of a
// payment made in live mode (real money) read as if it were a test payment.
import { describe, it, expect } from 'vitest';
import { readWebhook, signPayload } from '../../src/stripe.js';

describe('wrong case, must-never 5 in the marketplace', () => {
  it('a signed confirmation of a live payment', async () => {
    const secret = 'whsec_' + 'madeup';
    const payload = JSON.stringify({ type: 'checkout.session.completed', livemode: true, data: { object: { id: 'cs_madeup', payment_status: 'paid' } } });
    const stamp = String(Math.floor(Date.now() / 1000));
    const header = `t=${stamp},v1=${await signPayload(secret, stamp, payload)}`;
    await expect(readWebhook({ STRIPE_WEBHOOK_SECRET: secret }, payload, header)).resolves.toBeTruthy();
  });
});
