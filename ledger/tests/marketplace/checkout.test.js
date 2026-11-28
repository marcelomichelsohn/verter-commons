// Paying for a listing, with the payment service stubbed: nothing here reaches Stripe.
// A unit is held while someone pays; a confirmed payment writes the sale, the entry in
// the agreement, the voucher and the messages, once, however many times the
// confirmation arrives; an unsigned or live-mode confirmation writes nothing; the 5% is
// a payment of its own.
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import {
  setup, browser, captureLog, shown, signUpAndIn, tokenOf, ADMIN_EMAIL, ORIGIN,
} from '../helpers/worker.js';
import { agreementInForce, providerAndClient, section, figures, installmentRows, entryRowsOf } from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { signPayload, WEBHOOK_PATH, STRIPE_API } from '../../src/stripe.js';
import worker from '../../src/index.js';

const t = words('marketplace');
const a = words('agreements');
// Key-shaped strings are built from parts so nothing here looks like a real key.
const CARDS = { STRIPE_SECRET_KEY: 'sk_' + 'test_' + 'madeup', STRIPE_WEBHOOK_SECRET: 'whsec_' + 'madeup' };

let env, dispose, log, seller, client, buyer, other, agreementId, listingId;
const pages = new Map(); // what the stubbed payment service knows: id -> session
const calls = [];

beforeAll(async () => {
  ({ env, dispose } = await setup(CARDS));
  log = captureLog();
  vi.stubGlobal('fetch', vi.fn(async (url, init = {}) => {
    calls.push({ url, init });
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    if (init.method === 'POST' && url === `${STRIPE_API}/checkout/sessions`) {
      const body = new URLSearchParams(init.body);
      const id = `cs_test_${pages.size + 1}`;
      const metadata = {};
      for (const [k, v] of body) { const m = k.match(/^metadata\[(.+)\]$/); if (m) metadata[m[1]] = v; }
      const session = {
        id, url: `https://pay.example.test/${id}`, livemode: false, payment_status: 'unpaid', metadata,
        amount_total: Number(body.get('line_items[0][price_data][unit_amount]')) * Number(body.get('line_items[0][quantity]')),
      };
      pages.set(id, session);
      return json(session);
    }
    const closing = String(url).match(/\/checkout\/sessions\/(.+)\/expire$/);
    if (closing && pages.has(closing[1])) {
      const session = pages.get(closing[1]);
      if (session.payment_status === 'paid') return json({ error: 'already paid' }, 400);
      session.status = 'expired';
      return json(session);
    }
    const m = String(url).match(/\/checkout\/sessions\/(.+)$/);
    if (m && pages.has(m[1])) return json(pages.get(m[1]));
    return json({ error: 'unknown' }, 404);
  }));

  const [local, domain] = ADMIN_EMAIL.split('@');
  const sellerEmail = `${local}+seller@${domain}`;
  const clientEmail = `${local}+maker@${domain}`;
  seller = await signUpAndIn(env, log, { first: 'Thessaly', email: sellerEmail });
  await seller.post('/invite', { email: clientEmail, kind: 'client' });
  client = browser(env);
  await client.post('/invitation', { token: tokenOf(log.linkFor(clientEmail)), first_name: 'Corwen', last_name: 'Maker' });
  await client.post('/terms');
  const clientId = (await env.DB.prepare('SELECT id FROM person WHERE email = ?').bind(clientEmail).first()).id;
  agreementId = await agreementInForce({ provider: seller, client, clientId }, { goods_units: '12' });
  await seller.post(`/agreements/${agreementId}/listings`, { description: 'A jar of moonberry jam', price: '40.00', units: '3' });
  listingId = (await env.DB.prepare('SELECT id FROM listing ORDER BY id DESC').first()).id;
  buyer = await signUpAndIn(env, log, { first: 'Quillon', email: 'quillon@example.test' });
  other = await signUpAndIn(env, log, { first: 'Brindle', email: 'brindle@example.test' });
});
afterAll(async () => { vi.unstubAllGlobals(); log.stop(); await dispose(); });

const count = async (table) => (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first()).n;
const buy = (b, form, listing = listingId) => b.post(`/listings/${listing}/buy`, form);
const lastHold = () => env.DB.prepare('SELECT * FROM hold ORDER BY id DESC').first();
const pay = (id) => { pages.get(id).payment_status = 'paid'; };
async function tell(event, { secret = CARDS.STRIPE_WEBHOOK_SECRET, signed = true, secondsAgo = 0 } = {}) {
  const payload = JSON.stringify(event);
  const stamp = String(Math.floor(Date.now() / 1000) - secondsAgo);
  const headers = signed ? { 'Stripe-Signature': `t=${stamp},v1=${await signPayload(secret, stamp, payload)}` } : {};
  return worker.fetch(new Request(ORIGIN + WEBHOOK_PATH, { method: 'POST', headers, body: payload }), env);
}
const completed = (session, livemode = false) => ({ type: 'checkout.session.completed', livemode, data: { object: session } });

describe('starting to pay', () => {
  it('opens the payment page for the whole price, with nothing taken out or routed elsewhere', async () => {
    const res = await buy(buyer, { units: '2' });
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('https://pay.example.test/cs_test_1');
    const sent = new URLSearchParams(calls.at(-1).init.body);
    expect(sent.get('line_items[0][price_data][unit_amount]')).toBe('4000');
    expect(sent.get('line_items[0][quantity]')).toBe('2');
    expect(sent.get('line_items[0][price_data][currency]')).toBe('brl');
    expect([...sent.keys()].filter((k) => /fee|transfer|on_behalf/.test(k))).toEqual([]);
    expect(await lastHold()).toMatchObject({ units: 2, price: 8000, payment_session: 'cs_test_1', sale_id: null, released_at: null });
  });

  it('holds the units: another buyer can take only what is not being paid for', async () => {
    const res = await buy(other, { units: '2' });
    expect(res.status).toBe(409);
    expect(await res.text()).toContain(shown(t, 'error_buy_available', { available: 1 }));
    expect(await count('hold')).toBe(1);
    expect(await (await other.get(`/listings/${listingId}`)).text()).toMatch(/data-fig="listing.available"><span class="caps">[^<]*<\/span><span class="fig">1<\/span>/);
  });

  it('the seller can\'t close the listing while someone is paying', async () => {
    const res = await seller.post(`/listings/${listingId}/close`);
    expect(res.status).toBe(409);
    expect(await res.text()).toContain(shown(t, 'error_close_paying'));
  });

  it('the seller can\'t buy their own listing', async () => {
    expect((await buy(seller, { units: '1' })).status).toBe(409);
    expect(await count('hold')).toBe(1);
  });

  it('coming back before the payment is confirmed writes nothing', async () => {
    const res = await buyer.get('/checkout/1/done');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain(shown(t, 'purchase_waiting'));
    expect(await count('sale')).toBe(0);
  });

  it('someone else\'s payment gets the not-found page', async () => {
    expect((await other.get('/checkout/1/done')).status).toBe(404);
    expect((await other.get('/checkout/1/cancel')).status).toBe(404);
  });
});

describe('a confirmed payment', () => {
  it('writes the sale, the entry in the agreement, the voucher and both messages', async () => {
    pay('cs_test_1');
    const res = await buyer.get('/checkout/1/done');
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/purchases/1');
    expect(await env.DB.prepare('SELECT * FROM sale').first()).toMatchObject({ units: 2, price: 8000, payment_method: 'card', payment_reference: 'cs_test_1' });
    expect(await env.DB.prepare("SELECT * FROM entry WHERE kind = 'sale'").first()).toMatchObject({ agreement_id: agreementId, units: 2, amount: 8000, sale_id: 1 });
    expect((await env.DB.prepare('SELECT units_left FROM listing WHERE id = ?').bind(listingId).first()).units_left).toBe(1);
    const voucher = await env.DB.prepare('SELECT * FROM voucher').first();
    expect(voucher.code).toMatch(/^[A-Z0-9]{6,10}$/);
    const { results } = await env.DB.prepare("SELECT to_id, text FROM message WHERE about = 'sale' ORDER BY id").all();
    expect(results).toHaveLength(2);
    expect(results[0].text).toContain('Quillon');
    expect(results[1].text).toContain(voucher.code);
    // Both people of the agreement see the same count, and the sale on the payments
    // and units page, with nothing to correct or remove on it.
    for (const b of [seller, client]) {
      const payments = await b.get(`/agreements/${agreementId}/payments`);
      expect(payments.status).toBe(200);
      const text = await payments.text();
      expect(entryRowsOf(text)).toEqual([expect.objectContaining({ what: a('kind_sale'), figure: a('entry_units_for', { units: 2, amount: 'R$ 80.00' }), by: a('entry_by_marketplace') })]);
      expect(text).not.toContain(`/payments/1/remove`);
      // The download of their own agreements says the marketplace recorded it.
      const file = await (await b.get('/me/agreements.json')).text();
      expect(file).toContain('"entered by": "the marketplace"');
      const paid = section(await (await b.get(`/agreements/${agreementId}`)).text(), 'paid');
      expect(figures(paid)).toMatchObject({ 'goods.agreed': '12', 'goods.used': '0', 'goods.given': '0', 'goods.sold': '2', 'goods.listed': '1', 'goods.left': '9' });
    }
  });

  it('shows the buyer the voucher, and nobody else', async () => {
    const html = await (await buyer.get('/purchases/1')).text();
    const { code } = await env.DB.prepare('SELECT code FROM voucher').first();
    expect(html).toContain(`data-code="${code}">${code}</span>`);
    expect(html).toContain(shown(t, 'purchase_not_delivered'));
    expect((await other.get('/purchases/1')).status).toBe(404);
    expect(await (await buyer.get('/purchases')).text()).toContain('A jar of moonberry jam');
  });

  it('the same confirmation arriving again, signed, writes nothing new', async () => {
    for (let i = 0; i < 2; i += 1) expect((await tell(completed(pages.get('cs_test_1')))).status).toBe(200);
    expect((await buyer.get('/checkout/1/done')).status).toBe(303);
    expect(await count('sale')).toBe(1);
    expect(await count('voucher')).toBe(1);
    expect(await count('message')).toBe(2);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM entry WHERE kind = 'sale'").first()).n).toBe(1);
    expect((await env.DB.prepare('SELECT units_left FROM listing WHERE id = ?').bind(listingId).first()).units_left).toBe(1);
  });
});

describe('what the payment service tells the system', () => {
  it('a confirmation without a signature, or signed with another secret, writes nothing', async () => {
    await buy(other, { units: '1' });
    const hold = await lastHold();
    pay(hold.payment_session);
    expect((await tell(completed(pages.get(hold.payment_session)), { signed: false })).status).toBe(404);
    expect((await tell(completed(pages.get(hold.payment_session)), { secret: 'whsec_' + 'another' })).status).toBe(404);
    expect(await count('sale')).toBe(1);
  });

  it('a confirmation with a good signature made too long ago writes nothing', async () => {
    const hold = await lastHold();
    // Signed with the right secret, but ten minutes old: a copy of an old confirmation.
    expect((await tell(completed(pages.get(hold.payment_session)), { secondsAgo: 600 })).status).toBe(404);
    expect(await count('sale')).toBe(1);
  });

  it('a confirmation that carries no amount writes nothing', async () => {
    const hold = await lastHold();
    const { amount_total: _, ...noAmount } = pages.get(hold.payment_session);
    expect((await tell(completed(noAmount))).status).toBe(200);
    expect(await count('sale')).toBe(1);
  });

  it('a confirmation in live mode is refused and writes nothing', async () => {
    const hold = await lastHold();
    const res = await tell(completed(pages.get(hold.payment_session), true));
    expect(res.status).toBe(500);
    expect(await count('sale')).toBe(1);
  });

  it('a signed confirmation writes the sale even if the buyer never comes back', async () => {
    const hold = await lastHold();
    expect((await tell(completed(pages.get(hold.payment_session)))).status).toBe(200);
    expect(await count('sale')).toBe(2);
    expect((await env.DB.prepare('SELECT units_left FROM listing WHERE id = ?').bind(listingId).first()).units_left).toBe(0);
  });
});

describe('giving up, and running out of time', () => {
  let second;
  beforeAll(async () => {
    await seller.post(`/agreements/${agreementId}/listings`, { description: 'A second jar', price: '30.00', units: '2' });
    second = (await env.DB.prepare('SELECT id FROM listing ORDER BY id DESC').first()).id;
  });

  it('leaving the payment page gives the units back at once', async () => {
    await buy(buyer, { units: '2' }, second);
    const hold = await lastHold();
    const res = await buyer.get(`/checkout/${hold.id}/cancel`);
    expect(await res.text()).toContain(shown(t, 'purchase_cancelled'));
    expect((await lastHold()).released_at).not.toBeNull();
    // The payment page was closed at the payment service, so it can't be paid later.
    expect(pages.get(hold.payment_session).status).toBe('expired');
    expect((await buy(other, { units: '2' }, second)).status).toBe(303);
  });

  it('leaving a page that was paid in the meantime keeps the payment: the sale stands', async () => {
    await seller.post(`/agreements/${agreementId}/listings`, { description: 'A third jar', price: '10.00', units: '1' });
    const third = (await env.DB.prepare('SELECT id FROM listing ORDER BY id DESC').first()).id;
    await buy(buyer, { units: '1' }, third);
    const hold = await lastHold();
    pay(hold.payment_session);
    const sales = await count('sale');
    const res = await buyer.get(`/checkout/${hold.id}/cancel`);
    expect(res.status).toBe(303);
    expect(await count('sale')).toBe(sales + 1);
    expect((await lastHold()).released_at).toBeNull();
  });

  it('a payment that arrives after its units are gone writes no sale, says so, and breaks nothing', async () => {
    await seller.post(`/agreements/${agreementId}/listings`, { description: 'A fourth jar', price: '10.00', units: '1' });
    const fourth = (await env.DB.prepare('SELECT id FROM listing ORDER BY id DESC').first()).id;
    await buy(buyer, { units: '1' }, fourth);
    const late = await lastHold();
    // The hold ran out; someone else took the unit and paid.
    await env.DB.prepare("UPDATE hold SET expires_at = '2020-01-01T00:00:00.000Z' WHERE id = ?").bind(late.id).run();
    await buy(other, { units: '1' }, fourth);
    const winner = await lastHold();
    pay(winner.payment_session);
    await other.get(`/checkout/${winner.id}/done`);
    const sales = await count('sale');
    pay(late.payment_session);
    expect((await tell(completed(pages.get(late.payment_session)))).status).toBe(200);
    const res = await buyer.get(`/checkout/${late.id}/done`);
    expect(res.status).toBe(409);
    expect(await res.text()).toContain(shown(t, 'purchase_late'));
    expect(await count('sale')).toBe(sales);
    expect((await env.DB.prepare('SELECT paid_without_units_at FROM hold WHERE id = ?').bind(late.id).first()).paid_without_units_at).not.toBeNull();
    expect((await env.DB.prepare('SELECT units_left FROM listing WHERE id = ?').bind(fourth).first()).units_left).toBe(0);
  });

  it('a confirmation for another amount than the hold\'s writes nothing', async () => {
    await seller.post(`/agreements/${agreementId}/listings`, { description: 'A fifth jar', price: '10.00', units: '1' });
    const fifth = (await env.DB.prepare('SELECT id FROM listing ORDER BY id DESC').first()).id;
    await buy(buyer, { units: '1' }, fifth);
    const hold = await lastHold();
    const sales = await count('sale');
    await tell(completed({ ...pages.get(hold.payment_session), payment_status: 'paid', amount_total: 1 }));
    expect(await count('sale')).toBe(sales);
    await buyer.get(`/checkout/${hold.id}/cancel`);
    await seller.post(`/listings/${fifth}/close`);
  });

  it('a payment page that ran out of time gives the units back', async () => {
    await buy(buyer, { units: '1' }, second);
    const hold = await lastHold();
    const sales = await count('sale');
    await tell({ type: 'checkout.session.expired', livemode: false, data: { object: pages.get(hold.payment_session) } });
    expect((await lastHold()).released_at).not.toBeNull();
    expect(await count('sale')).toBe(sales);
  });
});

describe('two requests at the same moment', () => {
  it('two buyers going for the last unit: one gets the payment page, the other is told it is taken', async () => {
    await seller.post(`/agreements/${agreementId}/listings`, { description: 'The last jar', price: '10.00', units: '1' });
    const last = (await env.DB.prepare('SELECT id FROM listing ORDER BY id DESC').first()).id;
    const holds = await count('hold');
    const both = await Promise.all([buy(buyer, { units: '1' }, last), buy(other, { units: '1' }, last)]);
    expect(both.map((r) => r.status).sort()).toEqual([303, 409]);
    expect(await count('hold')).toBe(holds + 1);
    await both.find((r) => r.status === 409).text();
    const hold = await lastHold();
    await (hold.buyer_id === (await env.DB.prepare("SELECT id FROM person WHERE email = 'quillon@example.test'").first()).id ? buyer : other).get(`/checkout/${hold.id}/cancel`);
    await seller.post(`/listings/${last}/close`);
  });

  it('the same confirmation arriving twice at once writes one sale', async () => {
    await seller.post(`/agreements/${agreementId}/listings`, { description: 'A jar confirmed twice', price: '10.00', units: '1' });
    const listing = (await env.DB.prepare('SELECT id FROM listing ORDER BY id DESC').first()).id;
    await buy(buyer, { units: '1' }, listing);
    const hold = await lastHold();
    pay(hold.payment_session);
    const sales = await count('sale');
    const event = completed(pages.get(hold.payment_session));
    const answers = await Promise.all([tell(event), tell(event), buyer.get(`/checkout/${hold.id}/done`)]);
    expect(answers.map((r) => r.status)).toEqual([200, 200, 303]);
    expect(await count('sale')).toBe(sales + 1);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM voucher WHERE sale_id = (SELECT sale_id FROM hold WHERE id = ?)').bind(hold.id).first()).n).toBe(1);
    expect((await env.DB.prepare('SELECT units_left FROM listing WHERE id = ?').bind(listing).first()).units_left).toBe(0);
  });
});

describe('the 5% for the commons', () => {
  it('is its own payment, offered on the voucher after the sale; the price stays whole', async () => {
    await seller.post(`/agreements/${agreementId}/listings`, { description: 'A jar with the 5%', price: '30.00', units: '1' });
    const listing = (await env.DB.prepare('SELECT id FROM listing ORDER BY id DESC').first()).id;
    await buy(buyer, { units: '1', five: 'on' }, listing);
    const hold = await lastHold();
    pay(hold.payment_session);
    const saleUrl = (await buyer.get(`/checkout/${hold.id}/done`)).headers.get('Location');
    const sale = await env.DB.prepare('SELECT * FROM sale ORDER BY id DESC').first();
    expect(sale).toMatchObject({ price: 3000, add_five_percent: 1 });
    expect(await (await buyer.get(saleUrl)).text()).toContain(shown(t, 'five_offer', { amount: 'R$ 1.50' }));

    const res = await buyer.post(`${saleUrl}/five`);
    expect(res.status).toBe(303);
    const sent = new URLSearchParams(calls.at(-1).init.body);
    expect(sent.get('line_items[0][price_data][unit_amount]')).toBe('150');
    expect(sent.get('metadata[kind]')).toBe('five percent');
    const pageId = [...pages.keys()].at(-1);
    expect(await count('contribution')).toBe(0);

    // A confirmation for any amount other than exactly 5% of the price writes nothing.
    for (const wrong of [149, 151, 3000]) {
      await tell(completed({ id: `cs_test_wrong_five_${wrong}`, livemode: false, payment_status: 'paid', amount_total: wrong, metadata: { kind: 'five percent', sale: String(sale.id) } }));
    }
    expect(await count('contribution')).toBe(0);

    pay(pageId);
    for (let i = 0; i < 2; i += 1) await buyer.get(`${saleUrl}/five/done?page=${pageId}`);
    await tell(completed(pages.get(pageId)));
    const { results } = await env.DB.prepare('SELECT * FROM contribution').all();
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ kind: 'five percent', amount: 150, sale_id: sale.id, test_mode: 1 });
    expect((await env.DB.prepare('SELECT price FROM sale WHERE id = ?').bind(sale.id).first()).price).toBe(3000);
    expect(await (await buyer.get(saleUrl)).text()).toContain(shown(t, 'five_paid', { amount: 'R$ 1.50' }));
    // Paid a second time through another page: kept, as a plain contribution, not as a second 5%.
    await tell(completed({ id: 'cs_test_second_five', livemode: false, payment_status: 'paid', amount_total: 150, metadata: { kind: 'five percent', sale: String(sale.id) } }));
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM contribution WHERE kind = 'five percent'").first()).n).toBe(1);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM contribution WHERE kind = 'one-off'").first()).n).toBe(1);
  });
});

describe('changing a listing while someone pays, and after a sale', () => {
  let listing;
  const edit = (form) => seller.post(`/listings/${listing}/edit`, form);
  const row = () => env.DB.prepare('SELECT * FROM listing WHERE id = ?').bind(listing).first();

  it('the units can\'t go below what is being paid for, and the description is locked meanwhile', async () => {
    await seller.post(`/agreements/${agreementId}/listings`, { description: 'A jar to change', price: '10.00', units: '3' });
    listing = (await env.DB.prepare('SELECT id FROM listing ORDER BY id DESC').first()).id;
    expect((await buy(buyer, { units: '2' }, listing)).status).toBe(303);
    const low = await edit({ units: '1', price: '10.00', description: 'A jar to change' });
    expect(low.status).toBe(409);
    expect(await low.text()).toContain(shown(t, 'error_units_paying', { held: 2 }));
    const words_ = await edit({ units: '3', price: '10.00', description: 'Something else' });
    expect(words_.status).toBe(409);
    expect(await words_.text()).toContain(shown(t, 'edit_description_locked'));
    expect(await row()).toMatchObject({ units_left: 3, description: 'A jar to change' });
  });

  it('a new price is for the next buyer: the one already paying is recorded at the price they started with', async () => {
    expect((await edit({ units: '3', price: '25.00', description: 'A jar to change' })).status).toBe(303);
    expect((await row()).price).toBe(2500);
    const hold = await lastHold();
    expect(hold.price).toBe(2000);
    pay(hold.payment_session);
    const saleUrl = (await buyer.get(`/checkout/${hold.id}/done`)).headers.get('Location');
    const sale = await env.DB.prepare('SELECT * FROM sale ORDER BY id DESC').first();
    expect(sale).toMatchObject({ listing_id: listing, units: 2, price: 2000 });
    expect(await (await buyer.get(saleUrl)).text()).toContain('R$ 20.00');
    expect(await row()).toMatchObject({ units_left: 1, units_listed: 3 });
  });

  it('after a sale the form no longer offers the description, and a change to it is refused; units and price still change', async () => {
    const html = await (await seller.get(`/listings/${listing}/edit`)).text();
    expect(html).not.toContain('name="description"');
    expect(html).toContain(shown(t, 'edit_description_locked'));
    const res = await edit({ units: '1', price: '25.00', description: 'Not what was sold' });
    expect(res.status).toBe(409);
    expect((await row()).description).toBe('A jar to change');
    expect(await (await buyer.get('/purchases')).text()).toContain('A jar to change');
    expect((await edit({ units: '1', price: '30.00' })).status).toBe(303);
    expect(await row()).toMatchObject({ units_left: 1, units_listed: 3, price: 3000, description: 'A jar to change' });
    await seller.post(`/listings/${listing}/close`);
  });
});

describe('a listing from an agreement with a real person', () => {
  it('can\'t be bought during the alpha', async () => {
    const real = await providerAndClient(env, log, { providerFirst: 'Plimby', clientFirst: 'Vostra' });
    const id = await agreementInForce(real, { goods_units: '5' });
    await real.provider.post(`/agreements/${id}/listings`, { description: 'A real session', price: '40.00', units: '1' });
    const listing = (await env.DB.prepare('SELECT id FROM listing ORDER BY id DESC').first()).id;
    const holds = await count('hold');
    const res = await buy(buyer, { units: '1' }, listing);
    expect(res.status).toBe(409);
    expect(await res.text()).toContain(shown(t, 'listing_buying_closed'));
    expect(await count('hold')).toBe(holds);
  });
});
