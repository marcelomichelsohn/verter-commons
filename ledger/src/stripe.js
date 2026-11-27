// Card payments through Stripe's HTTP API, in test mode only: a payment page (Checkout
// Session) is made, the buyer pays on Stripe's site, and Stripe tells this Worker.
// The keys are Worker secrets the admin types into Cloudflare; a live key stops the
// Worker before any request is handled (src/guards/test-mode.js).
import { GuardError } from './guards/guard-error.js';

export const STRIPE_API = 'https://api.stripe.com/v1';
export const WEBHOOK_PATH = '/stripe/webhook';
const SIGNATURE_TOLERANCE_SECONDS = 300;

export const cardsAreSetUp = (env = {}) => Boolean(env.STRIPE_SECRET_KEY);

export class PaymentError extends Error {
  constructor(status) {
    // Only the status: the request and the answer can carry a person's details.
    super(`the payment service answered ${status}`);
    this.name = 'PaymentError';
    this.status = status;
  }
}

// Must-never 5: anything Stripe says happened in live mode is refused.
function assertTest(object) {
  if (object?.livemode !== false) throw new GuardError('must-never 5', 'the payment service answered outside test mode');
  return object;
}

// { a: { b: 1 }, c: [{ d: 2 }] } -> a[b]=1&c[0][d]=2, the form Stripe's API reads.
export function formEncode(value, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(value)) {
    if (v == null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') formEncode(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

async function call(env, method, path, body = null) {
  if (!cardsAreSetUp(env)) throw new PaymentError('not set up');
  const res = await fetch(`${STRIPE_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: body ? formEncode(body).toString() : undefined,
  });
  if (!res.ok) throw new PaymentError(res.status);
  return assertTest(await res.json());
}

// One payment page for one line: a name, an amount in cents and a quantity. Nothing is
// taken out of the payment and nothing is routed anywhere else: the whole amount lands
// in the one account the key belongs to.
//   metadata   what this Worker needs to recognise the payment when it is confirmed
//   expiresAt  a Date; Stripe closes the page then (at least 30 minutes ahead)
//   monthly    true for a payment that repeats every month until it is stopped
export function createPaymentPage(env, {
  name, unitAmount, quantity, currency, successUrl, cancelUrl, metadata, expiresAt, monthly = false,
}) {
  const priceData = { currency: currency.toLowerCase(), unit_amount: unitAmount, product_data: { name } };
  if (monthly) priceData.recurring = { interval: 'month' };
  return call(env, 'POST', '/checkout/sessions', {
    mode: monthly ? 'subscription' : 'payment',
    line_items: [{ quantity, price_data: priceData }],
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata,
    expires_at: Math.floor(expiresAt.getTime() / 1000),
  });
}

// Stops a monthly payment.
export const stopMonthly = (env, subscription) => call(env, 'DELETE', `/subscriptions/${encodeURIComponent(subscription)}`);

// Closes a payment page that hasn't been paid, so it can't be paid later.
export const closePaymentPage = (env, id) => call(env, 'POST', `/checkout/sessions/${encodeURIComponent(id)}/expire`);

export const readPaymentPage = (env, id) => call(env, 'GET', `/checkout/sessions/${encodeURIComponent(id)}`);

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function signPayload(secret, timestamp, payload) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`)));
}

const sameText = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

// What Stripe sent, once its signature is checked (the header is "t=<seconds>,v1=<hex>",
// the hex an HMAC-SHA256 of "<seconds>.<body>" with the webhook's secret). null when
// the signature is missing, wrong or too old, or when no secret is set.
export async function readWebhook(env, payload, header, now = Date.now()) {
  if (!env.STRIPE_WEBHOOK_SECRET || !header) return null;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=').map((s) => s.trim())).filter((p) => p.length === 2 && p[0] !== 'v1'));
  const signatures = header.split(',').map((p) => p.trim()).filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  const timestamp = Number(parts.t);
  if (!Number.isFinite(timestamp) || Math.abs(now / 1000 - timestamp) > SIGNATURE_TOLERANCE_SECONDS) return null;
  const expected = await signPayload(env.STRIPE_WEBHOOK_SECRET, parts.t, payload);
  if (!signatures.some((s) => sameText(s, expected))) return null;
  return assertTest(JSON.parse(payload));
}
