// After a sale: the buyer and the seller write to each other, and so do the seller and
// the client who delivers (never the buyer and the client); only the client marks a
// voucher delivered, and only once; each of the two people of a purchase writes one
// impression, the person written about replies once, edits show, and the admin's
// removal shows where the text was.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  setup, browser, captureLog, shown, signUpAndIn, tokenOf, ADMIN_EMAIL, ORIGIN,
} from '../helpers/worker.js';
import { agreementInForce } from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { assertMadeUpLabelled } from '../../src/guards/made-up-label.js';
import { recordSale } from '../../src/routes/checkout.js';

const t = words('marketplace');

let env, dispose, log, seller, client, buyer, outsider, admin, ids, saleId, code;

beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  const [local, domain] = ADMIN_EMAIL.split('@');
  const sellerEmail = `${local}+seller@${domain}`;
  const clientEmail = `${local}+maker@${domain}`;
  seller = await signUpAndIn(env, log, { first: 'Thessaly', email: sellerEmail });
  await seller.post('/invite', { email: clientEmail, kind: 'client' });
  client = browser(env);
  await client.post('/invitation', { token: tokenOf(log.linkFor(clientEmail)), first_name: 'Corwen', last_name: 'Maker' });
  await client.post('/terms');
  buyer = await signUpAndIn(env, log, { first: 'Quillon', email: 'quillon@example.test' });
  outsider = await signUpAndIn(env, log, { first: 'Brindle', email: 'brindle@example.test' });
  admin = await signUpAndIn(env, log, { first: 'Admin', email: ADMIN_EMAIL });
  const idOf = async (email) => (await env.DB.prepare('SELECT id FROM person WHERE email = ?').bind(email).first()).id;
  ids = { seller: await idOf(sellerEmail), client: await idOf(clientEmail), buyer: await idOf('quillon@example.test') };
  const agreementId = await agreementInForce({ provider: seller, client, clientId: ids.client }, { goods_units: '5' });
  await seller.post(`/agreements/${agreementId}/listings`, { description: 'A jar of moonberry jam', price: '40.00', units: '3' });
  const listingId = (await env.DB.prepare('SELECT id FROM listing').first()).id;
  // A paid sale, written the way a confirmed payment writes it.
  await env.DB.prepare("INSERT INTO hold (listing_id, buyer_id, units, price, payment_session, expires_at) VALUES (?, ?, 1, 4000, 'cs_test_made_up', '2099-01-01T00:00:00.000Z')")
    .bind(listingId, ids.buyer).run();
  saleId = await recordSale(env, env.DB, { id: 'cs_test_made_up', payment_status: 'paid', amount_total: 4000, metadata: { kind: 'sale', hold: '1' } }, ORIGIN);
  code = (await env.DB.prepare('SELECT code FROM voucher').first()).code;
});
afterAll(async () => { log.stop(); await dispose(); });

const write = (b, to, text) => b.post(`/sales/${saleId}/messages`, { to: String(to), text });
const messages = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM message WHERE from_id IS NOT NULL').first()).n;

describe('messages about a sale', () => {
  it('the buyer writes to the seller from the voucher, and the seller answers', async () => {
    expect(await (await buyer.get(`/purchases/${saleId}`)).text()).toContain(`action="/sales/${saleId}/messages"`);
    expect((await write(buyer, ids.seller, 'Could I pick it up on Saturday?')).status).toBe(303);
    const inbox = await (await seller.get('/messages')).text();
    expect(inbox).toContain('Could I pick it up on Saturday?');
    expect((await write(seller, ids.buyer, 'Saturday works.')).status).toBe(303);
    expect(await (await buyer.get('/messages')).text()).toContain('Saturday works.');
  });

  it('the seller tells the client, and the client answers the seller', async () => {
    expect((await write(seller, ids.client, 'One jar for Saturday, please.')).status).toBe(303);
    const inbox = await (await client.get('/messages')).text();
    expect(inbox).toContain('One jar for Saturday, please.');
    expect(inbox).not.toContain('Could I pick it up on Saturday?');
    expect((await write(client, ids.seller, 'It will be ready.')).status).toBe(303);
  });

  it('the buyer and the client don\'t write to each other, and an outsider writes to no one', async () => {
    const before = await messages();
    expect((await write(buyer, ids.client, 'Hello')).status).toBe(404);
    expect((await write(client, ids.buyer, 'Hello')).status).toBe(404);
    expect((await write(outsider, ids.seller, 'Hello')).status).toBe(404);
    expect(await messages()).toBe(before);
  });

  it('an empty message is refused', async () => {
    const res = await write(buyer, ids.seller, '');
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(shown(t, 'error_message_empty'));
  });
});

describe('to deliver', () => {
  it('the client sees what to deliver, with the voucher code', async () => {
    const html = await (await client.get('/deliveries')).text();
    expect(html).toContain(code);
    expect(html).toContain('A jar of moonberry jam');
  });

  it('only the client marks it delivered, and only once', async () => {
    expect((await seller.post(`/deliveries/${saleId}`)).status).toBe(404);
    expect((await buyer.post(`/deliveries/${saleId}`)).status).toBe(404);
    expect((await env.DB.prepare('SELECT redeemed_at FROM voucher').first()).redeemed_at).toBeNull();
    expect((await client.post(`/deliveries/${saleId}`)).status).toBe(303);
    const first = (await env.DB.prepare('SELECT redeemed_at FROM voucher').first()).redeemed_at;
    expect(first).not.toBeNull();
    const again = await client.post(`/deliveries/${saleId}`);
    expect(again.status).toBe(409);
    expect(await again.text()).toContain(shown(t, 'error_delivered_already'));
    expect((await env.DB.prepare('SELECT redeemed_at FROM voucher').first()).redeemed_at).toBe(first);
    expect(await (await buyer.get(`/purchases/${saleId}`)).text()).not.toContain(shown(t, 'purchase_not_delivered'));
  });
});

describe('impressions', () => {
  const about = (id) => `/people/${id}/impressions`;
  const impressions = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM impression').first()).n;

  it('the buyer writes about the seller; the page shows who delivered, and the made-up label', async () => {
    const res = await buyer.post(`/sales/${saleId}/impression`, { text: 'Kind and on time.' });
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe(about(ids.seller));
    const html = await (await outsider.get(about(ids.seller))).text();
    expect(html).toContain('Kind and on time.');
    expect(html).toContain('delivered by Corwen');
    assertMadeUpLabelled(html, ['Thessaly', 'Corwen']);
    expect(html).toContain(shown(t, 'impressions_report', { address: ADMIN_EMAIL }));
  });

  it('writing again edits it, and it shows as edited: still one impression per purchase', async () => {
    await buyer.post(`/sales/${saleId}/impression`, { text: 'Kind, and a day early.' });
    expect(await impressions()).toBe(1);
    const html = await (await outsider.get(about(ids.seller))).text();
    expect(html).toContain('Kind, and a day early.');
    expect(html).not.toContain('Kind and on time.');
    expect(html).toContain(`(${t('impression_edited')})`);
  });

  it('the person written about replies once; nobody else replies', async () => {
    const { id } = await env.DB.prepare('SELECT id FROM impression').first();
    expect((await buyer.post(`/impressions/${id}/reply`, { text: 'me' })).status).toBe(404);
    expect((await outsider.post(`/impressions/${id}/reply`, { text: 'me' })).status).toBe(404);
    expect((await seller.post(`/impressions/${id}/reply`, { text: 'Thank you.' })).status).toBe(303);
    expect((await seller.post(`/impressions/${id}/reply`, { text: 'Thank you, Quillon.' })).status).toBe(303);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM impression_reply').first()).n).toBe(1);
    expect(await (await buyer.get(about(ids.seller))).text()).toContain('Thank you, Quillon.');
  });

  it('the seller writes about the buyer; the client and an outsider write about no one', async () => {
    expect((await seller.post(`/sales/${saleId}/impression`, { text: 'Paid at once.' })).status).toBe(303);
    expect((await client.post(`/sales/${saleId}/impression`, { text: 'x' })).status).toBe(404);
    expect((await outsider.post(`/sales/${saleId}/impression`, { text: 'x' })).status).toBe(404);
    expect(await impressions()).toBe(2);
    expect(await (await seller.get(about(ids.buyer))).text()).toContain('Paid at once.');
  });

  it('only the admin removes one, and the removal shows where the text was', async () => {
    const { id } = await env.DB.prepare('SELECT id FROM impression WHERE by_person_id = ?').bind(ids.buyer).first();
    expect((await seller.post(`/impressions/${id}/remove/impression`)).status).toBe(404);
    expect((await env.DB.prepare('SELECT removed_at FROM impression WHERE id = ?').bind(id).first()).removed_at).toBeNull();
    expect((await admin.post(`/impressions/${id}/remove/impression`)).status).toBe(303);
    const html = await (await outsider.get(about(ids.seller))).text();
    expect(html).not.toContain('Kind, and a day early.');
    expect(html).toContain('Removed by the admin on');
    // A removed impression can't be written again by its author.
    expect((await buyer.post(`/sales/${saleId}/impression`, { text: 'Again' })).status).toBe(404);
  });

  it('a seller nobody wrote about yet has an empty page; a person who never sold or bought has none', async () => {
    const lonely = await signUpAndIn(env, log, { first: 'Wendeline', email: 'wendeline@example.test' });
    const lonelyId = (await env.DB.prepare('SELECT id FROM person WHERE email = ?').bind('wendeline@example.test').first()).id;
    expect((await buyer.get(about(lonelyId))).status).toBe(404);
    const res = await lonely.get(about(ids.client));
    expect(res.status).toBe(404);
    await env.DB.prepare('DELETE FROM impression_reply').run();
    await env.DB.prepare('DELETE FROM impression WHERE about_person_id = ?').bind(ids.buyer).run();
    const empty = await seller.get(about(ids.buyer));
    expect(empty.status).toBe(200);
    expect(await empty.text()).toContain('Nobody has written about');
  });

  it('someone not signed in is sent to sign in', async () => {
    expect((await browser(env).get(about(ids.seller))).status).toBe(303);
  });
});
