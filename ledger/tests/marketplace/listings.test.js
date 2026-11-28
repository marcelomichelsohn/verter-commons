// Listings: a provider puts units of an agreement up for sale, never more than are left
// by the one count; listed units can't be used, given or agreed away; the client adds a
// picture and a description; a listing from an agreement with a real person can't be
// bought during the alpha; closing gives the units back.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, browser, captureLog, shown, signUpAndIn, ADMIN_EMAIL, ORIGIN } from '../helpers/worker.js';
import { providerAndClient, agreementInForce, termsForm, section, figures, installmentRows } from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';
import { today } from '../../src/pages/format.js';
import { isMadeUpEmail } from '../../src/accounts/people.js';

const t = words('marketplace');
const a = words('agreements');

let env, dispose, log, p, id, day;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  p = await providerAndClient(env, log);
  id = await agreementInForce(p, { goods_units: '10' });
  day = today(env);
});
afterAll(async () => { log.stop(); await dispose(); });

const list = (b, form, agreement = id) => b.post(`/agreements/${agreement}/listings`, form);
const listingCount = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM listing').first()).n;
const lastListing = () => env.DB.prepare('SELECT * FROM listing ORDER BY id DESC').first();
const good = { description: 'A jar of moonberry jam', price: '40.00', units: '4' };
// The listing's figures, on the pack's stat tiles: { key: figure }.
const tiles = (html) => Object.fromEntries([...html.matchAll(/data-fig="([a-z.]+)"><span class="caps">[^<]*<\/span><span class="fig">([^<]*)<\/span>/g)].map((m) => [m[1], m[2]]));

describe('listing from an agreement', () => {
  it('the form starts at the client\'s own price and says how many can be listed', async () => {
    const html = await (await p.provider.get(`/agreements/${id}/listings`)).text();
    expect(html).toContain('value="47.00"');
    expect(figures(html)).toMatchObject({ 'units.left': '10', 'units.agreed': '10' });
  });

  it('refuses a listing with no description, a price of zero, or no whole number of units', async () => {
    for (const [change, key] of [[{ description: '' }, 'error_description'], [{ price: '0.00' }, 'error_price'], [{ units: '1.5' }, 'error_units'], [{ units: '0' }, 'error_units']]) {
      const res = await list(p.provider, { ...good, ...change });
      expect(res.status).toBe(400);
      expect(await res.text()).toContain(shown(t, key));
    }
    expect(await listingCount()).toBe(0);
  });

  it('refuses more units than are left', async () => {
    const res = await list(p.provider, { ...good, units: '11' });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(shown(t, 'error_units_left', { left: 10 }));
    expect(await listingCount()).toBe(0);
  });

  it('only the provider lists; the client is refused', async () => {
    const res = await list(p.client, good);
    expect(res.status).toBe(403);
    expect(await listingCount()).toBe(0);
  });

  it('a listing below the client\'s price is kept, and the agreement shows the units listed', async () => {
    expect((await list(p.provider, good)).status).toBe(303);
    const l = await lastListing();
    expect(l).toMatchObject({ agreement_id: id, price: 4000, units_listed: 4, units_left: 4, picture_source: null, closed_at: null });
    const paid = section(await (await p.client.get(`/agreements/${id}`)).text(), 'paid');
    expect(figures(paid)).toMatchObject({ 'goods.agreed': '10', 'goods.used': '0', 'goods.given': '0', 'goods.sold': '0', 'goods.listed': '4', 'goods.left': '6' });
  });

  it('listed units can\'t be listed twice, used or given', async () => {
    const res = await list(p.provider, { ...good, units: '7' });
    expect(await res.text()).toContain(shown(t, 'error_units_left', { left: 6 }));
    const used = await p.provider.post(`/agreements/${id}/payments`, { kind: 'unit used', units: '7', on_date: day });
    expect(used.status).toBe(400);
    expect(await used.text()).toContain(escapeHtml(a('error_entry_units_left', { left: 6, units: 7 })));
  });

  it('a change can\'t take the units below what is listed', async () => {
    const res = await p.provider.post(`/agreements/${id}/change`, termsForm({ goods_units: '3' }));
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(shown(a, 'error_goods_below_moved', { moved: 4 }));
  });
});

describe('the marketplace', () => {
  it('shows the listing to anyone signed in, with who invited the seller', async () => {
    const market = await (await p.client.get('/marketplace')).text();
    expect(market).toContain('A jar of moonberry jam');
    const l = await lastListing();
    const html = await (await p.client.get(`/listings/${l.id}`)).text();
    expect(tiles(html)['listing.available']).toBe('4');
    expect(html).toContain('signed up without an invitation');
    expect((await (await p.client.get(`/listings/${l.id}/picture`)).headers.get('content-type'))).toBe('image/svg+xml');
  });

  it('sends someone who is not signed in to sign in', async () => {
    const res = await browser(env).get('/marketplace');
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/sign-in');
  });

  it('a listing from an agreement with a real person can\'t be bought during the alpha', async () => {
    const l = await lastListing();
    const html = await (await p.client.get(`/listings/${l.id}`)).text();
    expect(html).toContain(shown(t, 'listing_buying_closed'));
  });

  it('a provider who just signed up is in the marketplace without an invitation', async () => {
    const stranger = await signUpAndIn(env, log, { first: 'Quillon', email: 'quillon@example.test' });
    expect(await (await stranger.get('/marketplace')).text()).toContain('A jar of moonberry jam');
  });
});

describe('the client adds a picture and a description', () => {
  const picture = (type = 'image/png') => {
    const fd = new FormData();
    fd.append('client_description', 'Made on Saturdays, in small batches.');
    fd.append('picture', new File(['made-up picture bytes'], 'jam.png', { type }));
    return fd;
  };

  it('the provider asks, and the client sees the request on the agreement\'s listings', async () => {
    const l = await lastListing();
    expect((await p.provider.post(`/listings/${l.id}/ask`)).status).toBe(303);
    const m = await env.DB.prepare("SELECT * FROM message WHERE about = 'picture request'").first();
    expect(m).toMatchObject({ to_id: p.clientId, from_id: p.providerId, about_listing_id: l.id });
    expect(m.text).toContain(`/listings/${l.id}/details`);
    const html = await (await p.client.get(`/agreements/${id}/listings`)).text();
    expect(html).toContain(`/listings/${l.id}/details`);
  });

  it('only that agreement\'s client reaches the page: the provider and a stranger get the not-found page', async () => {
    const l = await lastListing();
    expect((await p.provider.get(`/listings/${l.id}/details`)).status).toBe(404);
    const other = await providerAndClient(env, log, { providerFirst: 'Brindle', clientFirst: 'Oswin' });
    expect((await other.client.get(`/listings/${l.id}/details`)).status).toBe(404);
    expect((await other.client.post(`/listings/${l.id}/details`, picture())).status).toBe(404);
    expect((await other.provider.post(`/listings/${l.id}/close`)).status).toBe(404);
    expect((await lastListing()).closed_at).toBeNull();
  });

  it('refuses a file that is not a picture', async () => {
    const l = await lastListing();
    const res = await p.client.post(`/listings/${l.id}/details`, picture('application/pdf'));
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(shown(t, 'error_picture_type'));
  });

  it('keeps the client\'s picture and words, and the listing shows them', async () => {
    const l = await lastListing();
    expect((await p.client.post(`/listings/${l.id}/details`, picture())).status).toBe(303);
    expect(await lastListing()).toMatchObject({ picture_source: 'client', picture_type: 'image/png', client_description: 'Made on Saturdays, in small batches.' });
    const html = await (await p.provider.get(`/listings/${l.id}`)).text();
    expect(html).toContain('Made on Saturdays, in small batches.');
    const pic = await p.provider.get(`/listings/${l.id}/picture`);
    expect(pic.headers.get('content-type')).toBe('image/png');
    expect(await pic.text()).toBe('made-up picture bytes');
  });
});

describe('a free picture', () => {
  it('a listing with a free picture shows it with its credit; a name that is not in the list is refused', async () => {
    const bad = await list(p.provider, { ...good, units: '1', free_picture: 'no-such.jpg' });
    expect(bad.status).toBe(400);
    expect((await list(p.provider, { ...good, units: '1', free_picture: 'bread-basket.jpg' })).status).toBe(303);
    const l = await lastListing();
    expect(l).toMatchObject({ picture_source: 'free', picture_key: 'free:bread-basket.jpg' });
    const pic = await p.client.get(`/listings/${l.id}/picture`);
    expect(pic.status).toBe(303);
    expect(pic.headers.get('Location')).toBe('/free-pictures/bread-basket.jpg');
    const html = await (await p.client.get(`/listings/${l.id}`)).text();
    expect(html).toContain('Wikimedia Commons');
    expect(html).toContain('Adnergje');
    await p.provider.post(`/listings/${l.id}/close`);
  });

  it('every picture in the credits list has its file, and every file its credit', async () => {
    const { readdirSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    const { freePictures } = await import('../../src/marketplace/free-pictures.js');
    const files = readdirSync(fileURLToPath(new URL('../../../style/public/free-pictures/', import.meta.url))).filter((f) => f.endsWith('.jpg')).sort();
    expect(freePictures().map((f) => f.file).sort()).toEqual(files);
    for (const f of freePictures()) { expect(f.author).not.toBe(''); expect(f.licence).not.toBe(''); expect(f.source).toMatch(/^https:\/\/commons\.wikimedia\.org\//); }
  });
});

describe('closing a listing', () => {
  it('gives its unsold units back to the agreement and takes it off the marketplace', async () => {
    const l = await env.DB.prepare('SELECT * FROM listing WHERE closed_at IS NULL ORDER BY id DESC').first();
    expect((await p.provider.post(`/listings/${l.id}/close`)).status).toBe(303);
    expect((await env.DB.prepare('SELECT closed_at FROM listing WHERE id = ?').bind(l.id).first()).closed_at).not.toBeNull();
    const html = await (await p.provider.get(`/agreements/${id}/listings`)).text();
    expect(figures(html)).toMatchObject({ 'units.left': '10', 'units.agreed': '10' });
    expect(await (await p.client.get('/marketplace')).text()).toContain(shown(t, 'market_none'));
  });
});

describe('made-up people: the mark comes with the address', () => {
  it('an address in the plus form of the admin\'s email is made up; the admin\'s own is not', () => {
    const [local, domain] = ADMIN_EMAIL.split('@');
    expect(isMadeUpEmail(env, `${local}+debora@${domain}`)).toBe(true);
    expect(isMadeUpEmail(env, ADMIN_EMAIL)).toBe(false);
    expect(isMadeUpEmail(env, `${local}+@${domain}`)).toBe(false);
    expect(isMadeUpEmail(env, `someone+${local}@${domain}`)).toBe(false);
    expect(isMadeUpEmail({}, `${local}+debora@${domain}`)).toBe(false);
  });

  it('an account made with such an address is marked made up, and its listing names it by first name; buying is not closed for it', async () => {
    const [local, domain] = ADMIN_EMAIL.split('@');
    const sellerEmail = `${local}+seller@${domain}`;
    const clientEmail = `${local}+maker@${domain}`;
    const seller = await signUpAndIn(env, log, { first: 'Thessaly', email: sellerEmail });
    await seller.post('/invite', { email: clientEmail, kind: 'client' });
    const client = browser(env);
    const { tokenOf } = await import('../helpers/worker.js');
    await client.post('/invitation', { token: tokenOf(log.linkFor(clientEmail)), first_name: 'Corwen', last_name: 'Maker' });
    await client.post('/terms');
    const made = await env.DB.prepare('SELECT id, made_up FROM person WHERE email IN (?, ?) ORDER BY id').bind(sellerEmail, clientEmail).all();
    expect(made.results.map((r) => r.made_up)).toEqual([1, 1]);
    const madeUpId = await agreementInForce({ provider: seller, client, clientId: made.results[1].id }, { goods_units: '5' });
    expect((await list(seller, good, madeUpId)).status).toBe(303);
    const l = await lastListing();
    const html = await (await p.client.get(`/listings/${l.id}`)).text();
    expect(html).toContain('Thessaly');
    expect(html).not.toContain('made-up-label');
    expect(html).toContain(shown(t, 'buy_not_set_up'));
    expect(html).not.toContain(shown(t, 'listing_buying_closed'));
    expect(await (await p.client.get('/marketplace')).text()).toContain('Thessaly');
    // The picture request names the seller by first name, as plain text.
    await seller.post(`/listings/${l.id}/ask`);
    const asked = await env.DB.prepare("SELECT text FROM message WHERE about_listing_id = ?").bind(l.id).first();
    expect(asked.text).toContain('Thessaly');
    expect(asked.text).not.toContain('(made up)');
    // The client sees a mark next to "Messages" until they open them; the link in the
    // message can be clicked; an address of another site stays plain text.
    const mark = 'class="unread-dot"';
    expect(await (await client.get('/marketplace')).text()).toContain(mark);
    expect(await (await seller.get('/marketplace')).text()).not.toContain(mark);
    await env.DB.prepare("INSERT INTO message (to_id, from_id, about, text) VALUES (?, NULL, 'sale', 'See https://elsewhere.example.test/page now')").bind(made.results[1].id).run();
    const messages = await (await client.get('/messages')).text();
    const link = `${ORIGIN}/listings/${l.id}/details`;
    expect(messages).toContain(`<a href="${link}">${link}</a>`);
    expect(messages).not.toContain('<a href="https://elsewhere');
    expect(messages).not.toContain(mark);
    expect(await (await client.get('/marketplace')).text()).not.toContain(mark);
  });
});

describe('two listings sent at the same moment', () => {
  it('never list more units together than the agreement has left', async () => {
    const q = await providerAndClient(env, log, { providerFirst: 'Orrin', clientFirst: 'Maribel' });
    const agreement = await agreementInForce(q, { goods_units: '5' });
    const both = await Promise.all([
      list(q.provider, { ...good, units: '5' }, agreement),
      list(q.provider, { ...good, units: '5' }, agreement),
    ]);
    for (const r of both) await r.text();
    const listed = (await env.DB.prepare('SELECT COALESCE(SUM(units_left), 0) AS n FROM listing WHERE agreement_id = ? AND closed_at IS NULL').bind(agreement).first()).n;
    expect(listed).toBeLessThanOrEqual(5);
    // One goes through. The other is refused: 409 if it lost at the moment of writing,
    // 400 if it read the count after the first was already written.
    const statuses = both.map((r) => r.status).sort();
    expect(statuses[0]).toBe(303);
    expect([400, 409]).toContain(statuses[1]);
  });
});

describe('when the agreement ends', () => {
  it('its listings close on their own, the units stop counting as listed, and nothing new is listed', async () => {
    const q = await providerAndClient(env, log, { providerFirst: 'Halvard', clientFirst: 'Ysolde' });
    const agreement = await agreementInForce(q, { goods_units: '6' });
    expect((await list(q.provider, { ...good, units: '4' }, agreement)).status).toBe(303);
    const l = await lastListing();
    expect(l.closed_at).toBeNull();
    // Still running: opening the marketplace closes nothing.
    await q.client.get('/marketplace');
    expect((await env.DB.prepare('SELECT closed_at FROM listing WHERE id = ?').bind(l.id).first()).closed_at).toBeNull();

    // The end date passes (set straight in the records: the form refuses a past date).
    await env.DB.prepare("UPDATE agreement_version SET end_date = '2020-01-01' WHERE agreement_id = ?").bind(agreement).run();
    const market = await (await q.client.get('/marketplace')).text();
    expect(market).not.toContain(`href="/listings/${l.id}"`);
    expect((await env.DB.prepare('SELECT closed_at FROM listing WHERE id = ?').bind(l.id).first()).closed_at).not.toBeNull();
    const page = await (await q.provider.get(`/agreements/${agreement}/listings`)).text();
    expect(page).toContain(shown(t, 'listings_ended'));
    expect(figures(page)).toMatchObject({ 'units.left': '6', 'units.agreed': '6' });
    const res = await list(q.provider, { ...good, units: '1' }, agreement);
    expect(res.status).toBe(409);
    expect(await res.text()).toContain(shown(t, 'listings_ended'));
    // A listing of an agreement that is still running is untouched.
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM listing WHERE closed_at IS NULL AND agreement_id != ?').bind(agreement).first()).n).toBeGreaterThan(0);
  });
});

describe('the seller changes an open listing', () => {
  let q, agreement, l;
  const edit = (b, form, listing = l.id) => b.post(`/listings/${listing}/edit`, form);
  const row = () => env.DB.prepare('SELECT * FROM listing WHERE id = ?').bind(l.id).first();
  beforeAll(async () => {
    q = await providerAndClient(env, log, { providerFirst: 'Isaura', clientFirst: 'Benno' });
    agreement = await agreementInForce(q, { goods_units: '8' });
    await list(q.provider, { ...good, units: '3' }, agreement);
    l = await lastListing();
  });

  it('the listings page links to it for the seller, and the form starts from what the listing has', async () => {
    expect(await (await q.provider.get(`/agreements/${agreement}/listings`)).text()).toContain(`href="/listings/${l.id}/edit"`);
    expect(await (await q.client.get(`/agreements/${agreement}/listings`)).text()).not.toContain(`/listings/${l.id}/edit`);
    const html = await (await q.provider.get(`/listings/${l.id}/edit`)).text();
    expect(html).toContain('name="units" value="3"');
    expect(html).toContain('name="price" value="40.00"');
    expect(html).toContain('name="description"');
    expect(html).toContain(shown(t, 'edit_units_help', { most: 8 }));
  });

  it('raises the units within what the agreement has left, and the count follows', async () => {
    expect((await edit(q.provider, { units: '5', price: '40.00', description: good.description })).status).toBe(303);
    expect(await row()).toMatchObject({ units_left: 5, units_listed: 5 });
    const paid = section(await (await q.client.get(`/agreements/${agreement}`)).text(), 'paid');
    expect(figures(paid)).toMatchObject({ 'goods.agreed': '8', 'goods.used': '0', 'goods.given': '0', 'goods.sold': '0', 'goods.listed': '5', 'goods.left': '3' });
  });

  it('refuses to raise past what is left, also counting the agreement\'s other listings', async () => {
    await list(q.provider, { ...good, description: 'Another jar', units: '2' }, agreement);
    const res = await edit(q.provider, { units: '7', price: '40.00', description: good.description });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(shown(t, 'error_edit_units_most', { most: 6 }));
    expect((await row()).units_left).toBe(5);
  });

  it('lowers the units, and they go back to the agreement', async () => {
    expect((await edit(q.provider, { units: '2', price: '40.00', description: good.description })).status).toBe(303);
    expect(await row()).toMatchObject({ units_left: 2, units_listed: 2 });
    expect(figures(await (await q.provider.get(`/agreements/${agreement}/listings`)).text())).toMatchObject({ 'units.left': '4', 'units.agreed': '8', 'units.listed': '4' });
  });

  it('refuses none at all, a price of zero and an empty description', async () => {
    for (const [form, key] of [
      [{ units: '0', price: '40.00', description: 'A jar' }, 'error_units'],
      [{ units: '2', price: '0.00', description: 'A jar' }, 'error_price'],
      [{ units: '2', price: '40.00', description: '' }, 'error_description'],
    ]) {
      const res = await edit(q.provider, form);
      expect(res.status).toBe(400);
      expect(await res.text()).toContain(shown(t, key));
    }
    expect(await row()).toMatchObject({ units_left: 2, price: 4000, description: good.description });
  });

  it('changes the price and, while nothing was sold, the description', async () => {
    expect((await edit(q.provider, { units: '2', price: '55.50', description: 'A jar of plum jam' })).status).toBe(303);
    expect(await row()).toMatchObject({ units_left: 2, price: 5550, description: 'A jar of plum jam' });
  });

  it('only the seller: the client, a stranger and someone not signed in get nothing', async () => {
    const stranger = await signUpAndIn(env, log, { first: 'Odalys', email: 'odalys@example.test' });
    for (const b of [q.client, stranger]) {
      expect((await b.get(`/listings/${l.id}/edit`)).status).toBe(404);
      expect((await edit(b, { units: '1', price: '1.00', description: 'Taken over' })).status).toBe(404);
    }
    expect((await browser(env).get(`/listings/${l.id}/edit`)).status).toBe(303);
    expect(await row()).toMatchObject({ units_left: 2, price: 5550, description: 'A jar of plum jam' });
  });

  it('a closed listing can\'t be changed', async () => {
    await q.provider.post(`/listings/${l.id}/close`);
    expect((await q.provider.get(`/listings/${l.id}/edit`)).status).toBe(409);
    const res = await edit(q.provider, { units: '3', price: '40.00', description: 'Back again' });
    expect(res.status).toBe(409);
    expect(await row()).toMatchObject({ units_left: 2, description: 'A jar of plum jam' });
  });
});

describe('closing a listing', () => {
  it('is on the listing\'s own change page, never next to the link in the list', async () => {
    const q = await providerAndClient(env, log, { providerFirst: 'Edda', clientFirst: 'Tobin' });
    const agreement = await agreementInForce(q, { goods_units: '4' });
    await list(q.provider, { ...good, units: '2' }, agreement);
    const l = await lastListing();
    const listPage = await (await q.provider.get(`/agreements/${agreement}/listings`)).text();
    expect(listPage).toContain(`href="/listings/${l.id}/edit"`);
    expect(listPage).not.toContain(`action="/listings/${l.id}/close"`);
    const change = await (await q.provider.get(`/listings/${l.id}/edit`)).text();
    expect(change).toContain(`action="/listings/${l.id}/close"`);
    expect(change).toContain(shown(t, 'close_note'));
    // The client sees neither.
    const asClient = await (await q.client.get(`/agreements/${agreement}/listings`)).text();
    expect(asClient).not.toContain(`/listings/${l.id}/close`);
    expect(asClient).not.toContain(`/listings/${l.id}/edit`);
  });
});
