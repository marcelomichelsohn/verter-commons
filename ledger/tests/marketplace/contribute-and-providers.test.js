// Contributing and the providers page, with the payment service stubbed. Anyone
// contributes without an account, and a person who hasn't accepted the terms can too;
// a contribution is written once; the top of every page shows the cost and the total;
// the 2% counts what the rules say; a provider is on the public page only once they
// wrote their entry.
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import {
  setup, browser, captureLog, shown, signUpAndIn, sessionFor, tokenOf, ADMIN_EMAIL,
} from '../helpers/worker.js';
import { agreementInForce, figures } from '../helpers/agreements.js';
import { person } from '../helpers/fixtures.js';
import { words, costs } from '../../src/commons.js';
import { STRIPE_API } from '../../src/stripe.js';
import { receivedThroughLedger, twoPercentOf } from '../../src/money/received.js';
import { today, formatMoney } from '../../src/pages/format.js';

const t = words('contribute');
const pr = words('providers');
const common = words('common');
const CARDS = { STRIPE_SECRET_KEY: 'sk_' + 'test_' + 'madeup', STRIPE_WEBHOOK_SECRET: 'whsec_' + 'madeup' };

let env, dispose, log, provider, client, clientId, agreementId;
const pages = new Map();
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
        amount_total: Number(body.get('line_items[0][price_data][unit_amount]')),
        subscription: body.get('mode') === 'subscription' ? `sub_test_${id}` : null,
      };
      pages.set(id, session);
      return json(session);
    }
    if (init.method === 'DELETE' && String(url).startsWith(`${STRIPE_API}/subscriptions/`)) return json({ id: 'sub', status: 'canceled', livemode: false });
    const m = String(url).match(/\/checkout\/sessions\/(.+)$/);
    if (m && pages.has(m[1])) return json(pages.get(m[1]));
    return json({ error: 'unknown' }, 404);
  }));
  const [local, domain] = ADMIN_EMAIL.split('@');
  provider = await signUpAndIn(env, log, { first: 'Thessaly', email: `${local}+seller@${domain}` });
  await provider.post('/invite', { email: `${local}+maker@${domain}`, kind: 'client' });
  client = browser(env);
  await client.post('/invitation', { token: tokenOf(log.linkFor(`${local}+maker@${domain}`)), first_name: 'Corwen', last_name: 'Maker' });
  await client.post('/terms');
  clientId = (await env.DB.prepare('SELECT id FROM person WHERE first_name = ?').bind('Corwen').first()).id;
  agreementId = await agreementInForce({ provider, client, clientId }, { goods_units: '10' });
});
afterAll(async () => { vi.unstubAllGlobals(); log.stop(); await dispose(); });

const total = async () => (await env.DB.prepare('SELECT COALESCE(SUM(amount), 0) AS n FROM contribution').first()).n;
const lastPage = () => [...pages.keys()].at(-1);
const pay = (id) => { pages.get(id).payment_status = 'paid'; };
// The totals on the page's big numbers, as { 'contributed.everyone': 'R$ 0.00', ... } (data-big marks each one).
const bigs = (html) => Object.fromEntries([...html.matchAll(/data-big="([a-z.]+)"><span class="caps">[^<]*<\/span><span class="num">([^<]*)<\/span>/g)].map((m) => [m[1], m[2]]));

describe('contributing', () => {
  it('the top of every page shows the cost and the total, signed in or not', async () => {
    for (const html of [await (await browser(env).get('/')).text(), await (await provider.get('/me')).text()]) {
      expect(html).toContain(`<b>${shown(common, 'bar_cost_value', { cost: formatMoney(costs().total, env) })}</b>`);
      // The maintenance line is an estimate, not a bill, and the bar says so.
      expect(costs().estimated).toBeGreaterThan(0);
      expect(html).toContain(`<small>${shown(common, 'bar_cost_estimate', { amount: formatMoney(costs().estimated, env) })}</small>`);
      expect(html).toContain(`${shown(common, 'bar_given_label')} <b>R$ 0.00</b>`);
    }
    expect(costs().lines.length).toBeGreaterThan(0);
  });

  it('someone with no account contributes once; it is written once, however often it is confirmed', async () => {
    const visitor = browser(env);
    expect(await (await visitor.get('/contribute')).text()).toContain(shown(t, 'monthly_sign_in'));
    const res = await visitor.post('/contribute', { kind: 'once', amount: '20.00' });
    expect(res.status).toBe(303);
    const sent = new URLSearchParams(calls.at(-1).init.body);
    expect(sent.get('mode')).toBe('payment');
    expect(sent.get('line_items[0][price_data][unit_amount]')).toBe('2000');
    const id = lastPage();
    expect(await (await visitor.get(`/contribute/done?page=${id}`)).text()).toContain(shown(t, 'waiting'));
    expect(await total()).toBe(0);
    pay(id);
    for (let i = 0; i < 2; i += 1) expect(await (await visitor.get(`/contribute/done?page=${id}`)).text()).toContain(shown(t, 'thanks', { amount: 'R$ 20.00' }));
    expect(await total()).toBe(2000);
    expect(await env.DB.prepare('SELECT person_id, kind, test_mode FROM contribution').first()).toEqual({ person_id: null, kind: 'one-off', test_mode: 1 });
    expect(await (await browser(env).get('/')).text()).toContain(`${shown(common, 'bar_given_label')} <b>R$ 20.00</b>`);
  });

  it('a person who has not accepted the terms can still contribute', async () => {
    const id = await person(env.DB, { first_name: 'Vostra', email: 'vostra@example.test', is_provider: 1, terms_accepted_at: null, terms_version: null, made_up: 0 });
    const b = browser(env);
    b.cookie = await sessionFor(env.DB, id);
    expect((await b.get('/me')).headers.get('Location')).toBe('/terms');
    expect((await b.get('/contribute')).status).toBe(200);
  });

  it('refuses an amount that is not above zero, and a monthly one from someone not signed in', async () => {
    const visitor = browser(env);
    const bad = await visitor.post('/contribute', { kind: 'once', amount: '0' });
    expect(bad.status).toBe(400);
    expect(await bad.text()).toContain(shown(t, 'error_amount'));
    expect((await visitor.post('/contribute', { kind: 'monthly', amount: '10.00' })).status).toBe(403);
  });

  it('a monthly contribution repeats until its person stops it', async () => {
    const res = await provider.post('/contribute', { kind: 'monthly', amount: '15.00' });
    expect(res.status).toBe(303);
    const sent = new URLSearchParams(calls.at(-1).init.body);
    expect(sent.get('mode')).toBe('subscription');
    expect(sent.get('line_items[0][price_data][recurring][interval]')).toBe('month');
    const id = lastPage();
    pay(id);
    await provider.get(`/contribute/done?page=${id}`);
    expect(await total()).toBe(3500);
    const monthly = await env.DB.prepare('SELECT * FROM monthly_contribution').first();
    expect(monthly).toMatchObject({ amount: 1500, stopped_at: null });
    expect(await (await provider.get('/contribute')).text()).toContain(t('monthly_stop'));
    expect((await client.post('/contribute/stop', { id: String(monthly.id) })).status).toBe(404);
    expect((await provider.post('/contribute/stop', { id: String(monthly.id) })).status).toBe(303);
    expect(calls.at(-1).init.method).toBe('DELETE');
    expect((await env.DB.prepare('SELECT stopped_at FROM monthly_contribution').first()).stopped_at).not.toBeNull();
  });
});

describe('the 2% a provider is asked for', () => {
  it('counts money installments, revenue-share payments, sales, and units used or given at the client\'s price', () => {
    const version = { goods_unit_price: 4700 };
    const entries = [
      { kind: 'money installment', amount: 56000 },
      { kind: 'revenue-share payment', amount: 12000 },
      { kind: 'sale', amount: 8000, units: 2 },
      { kind: 'unit used', units: 1 },
      { kind: 'unit given', units: 2 },
      { kind: 'fee', amount: 6900 },
    ];
    expect(receivedThroughLedger([{ version, entries }])).toBe(56000 + 12000 + 8000 + 3 * 4700);
    expect(twoPercentOf(90100)).toBe(1802);
    expect(twoPercentOf(49)).toBe(0);
  });

  it('shows on the provider\'s page what they received and what 2% comes to', async () => {
    const day = today(env);
    await client.post(`/agreements/${agreementId}/payments`, { kind: 'money installment', amount: '560.00', on_date: day });
    await provider.post(`/agreements/${agreementId}/payments`, { kind: 'unit given', units: '2', on_date: day });
    const html = await (await provider.get('/contribute')).text();
    // 560.00 + 2 jars at 47.00 = 654.00; 2% = 13.08.
    expect(figures(html)).toMatchObject({ 'two.received': 'R$ 654.00', 'two.suggested': 'R$ 13.08', 'two.given': 'R$ 0.00' });
    // The amount is worked out by the system: whatever the form carries is ignored.
    expect(html).not.toContain('name="amount" value="13.08"');
    expect((await provider.post('/contribute', { kind: 'two', amount: '0.01' })).status).toBe(303);
    expect(new URLSearchParams(calls.at(-1).init.body).get('line_items[0][price_data][unit_amount]')).toBe('1308');
    const id = lastPage();
    pay(id);
    await provider.get(`/contribute/done?page=${id}`);
    expect((await env.DB.prepare("SELECT amount FROM contribution WHERE kind = 'suggested two percent'").first()).amount).toBe(1308);
    // The page keeps apart what everyone gave and what this person gave.
    const mine = (await env.DB.prepare('SELECT SUM(amount) AS n FROM contribution WHERE person_id = (SELECT provider_id FROM agreement WHERE id = ?)').bind(agreementId).first()).n;
    const after = await (await provider.get('/contribute')).text();
    expect(bigs(after)['contributed.yours']).toBe(`R$ ${(mine / 100).toFixed(2)}`);
    expect(bigs(after)['contributed.everyone']).toBe(`R$ ${((await total()) / 100).toFixed(2)}`);
    expect(bigs(await (await browser(env).get('/contribute')).text())['contributed.yours']).toBeUndefined();
    expect((await client.post('/contribute', { kind: 'two', amount: '1.00' })).status).toBe(404);
    // Once the 2% is given, asking again opens no payment page.
    const before = calls.length;
    expect((await provider.post('/contribute', { kind: 'two', amount: '500.00' })).status).toBe(303);
    expect(calls.length).toBe(before);
  });
});

describe('the providers page', () => {
  it('is public, and a provider is on it only once they wrote their entry', async () => {
    const visitor = browser(env);
    expect(await (await visitor.get('/providers')).text()).toContain(shown(pr, 'none'));
    const bad = await provider.post('/providers/mine', { shown_name: 'Thessaly Web', offers: '', contact: 'thessaly@example.test' });
    expect(bad.status).toBe(400);
    expect((await provider.post('/providers/mine', { shown_name: 'Thessaly Web', offers: 'Small online shops.', contact: 'thessaly@example.test', links: 'https://example.test/thessaly' })).status).toBe(303);
    const html = await (await visitor.get('/providers')).text();
    expect(html).toContain('Small online shops.');
    expect(html).toContain('Thessaly Web');
    expect(html).not.toContain('made-up-label');
    expect(html).not.toContain('Corwen');
  });

  it('a client has no entry to write, and nobody writes one without signing in', async () => {
    expect((await client.get('/providers/mine')).status).toBe(403);
    await client.post('/providers/mine', { shown_name: 'Corwen', offers: 'x', contact: 'y' });
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM provider_entry').first()).n).toBe(1);
    expect((await browser(env).get('/providers/mine')).headers.get('Location')).toBe('/sign-in');
  });

  it('removing the entry takes the provider off the page', async () => {
    expect((await provider.post('/providers/mine/remove')).status).toBe(303);
    expect(await (await browser(env).get('/providers')).text()).toContain(shown(pr, 'none'));
  });
});
