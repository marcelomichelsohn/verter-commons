// The admin's page: only the admin reaches it; the list shows nothing from inside an
// agreement; opening one is a POST that writes exactly one opening before the details
// are shown; the admin's page lists the openings (the two people aren't shown them); the
// admin never gets the original.
// Names and amounts are made up.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  setup, captureLog, browser, signUpAndIn, tokenOf, ADMIN_EMAIL, shown,
} from '../helpers/worker.js';
import {
  providerAndClient, agreementWithEverything, agreementInForce, termsForm, section, changes,
} from '../helpers/agreements.js';
import { seedAgreement } from '../helpers/fixtures.js';
import { words } from '../../src/commons.js';
import { assertReadLeavesOpening } from '../../src/guards/index.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';
import { findByEmail } from '../../src/accounts/people.js';
import { formatMoment } from '../../src/pages/format.js';
import * as admin from '../../src/routes/admin.js';

const t = words('admin');
const a = words('agreements');

let env, dispose, log, parties, id, adminB, adminId;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  parties = await providerAndClient(env, log);
  id = await agreementWithEverything(parties);
  adminB = await signUpAndIn(env, log, { first: 'Teglin', last: 'Snorkelby', email: ADMIN_EMAIL });
  adminId = (await findByEmail(env.DB, ADMIN_EMAIL)).id;
});
afterAll(async () => { log.stop(); await dispose(); });

const openings = async () => (await env.DB.prepare('SELECT * FROM opening WHERE agreement_id = ? ORDER BY id').bind(id).all()).results;
const mainOf = (html) => html.slice(html.indexOf('<main>'), html.indexOf('</main>'));
const openPath = (agreementId) => `/admin/agreements/${agreementId}/open`;
// The rows of a table whose <tr> carries `attr`, each as { cell: text } (data-cell marks each cell).
const rowsOf = (html, attr) => [...html.matchAll(new RegExp(`<tr ${attr}[^>]*>([^]*?)</tr>`, 'g'))].map((m) => Object.fromEntries(
  [...m[1].matchAll(/data-cell="([a-z]+)">([^]*?)<\/td>/g)].map(([, k, v]) => [k, v.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()]),
));

describe('the list', () => {
  it('shows the two first names, whether it is in force and the day it was signed', async () => {
    const res = await adminB.get('/admin');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(shown(t, 'opening_note'));
    // One row of the table: the two first names, in force or not, the day it was signed.
    expect(rowsOf(html, `data-agreement="${id}"`)[0]).toMatchObject({
      provider: 'Plimby', client: 'Vostra', state: t('in_force_yes'), signed: '14 Oct 2026',
    });
    expect(html).toContain(`action="${openPath(id)}"`);
  });

  it('shows no amount, no line of the terms and no goods', async () => {
    const html = mainOf(await (await adminB.get('/admin')).text());
    // Every line of the seeded agreement's terms that could be recognized on a page
    // (the choice of what the share counts on is a single common word, so it is left out).
    const values = Object.entries(termsForm({ goods_units: '70' }))
      .filter(([k, v]) => !['share_counted_on', 'report_by', 'pays_goods', 'pays_share'].includes(k) && v.length >= 4)
      .map(([, v]) => v);
    for (const v of [...values, '13,300.00', '8,300.00', 'R$', 'original.pdf']) {
      expect(html, v).not.toContain(escapeHtml(v));
    }
  });

  it('prints a made-up person by first name, with no tag', async () => {
    await seedAgreement(env.DB, { madeUp: true, provider: { first_name: 'Orvak' }, client: { first_name: 'Selbin' } });
    const html = await (await adminB.get('/admin')).text();
    expect(html).toContain('Orvak');
    expect(html).toContain('Selbin');
    expect(html).not.toContain('made-up-label');
  });
});

describe('only the admin reaches it', () => {
  let outsiders;
  beforeAll(async () => {
    const other = await providerAndClient(env, log, { providerFirst: 'Marnox', clientFirst: 'Quillet' });
    outsiders = {
      'one of the two people': parties.provider, 'another signed-in person': other.provider, 'no one signed in': browser(env),
    };
  });

  for (const who of ['one of the two people', 'another signed-in person', 'no one signed in']) {
    it(`${who} gets the not-found page on every admin route, and nothing is recorded`, async () => {
      const b = outsiders[who];
      const notFound = await (await b.get('/no-such-page')).text();
      const before = (await openings()).length;
      expect(admin.routes.length).toBeGreaterThan(0);
      for (const route of admin.routes) {
        const path = route.path.replace(':id', String(id));
        const res = route.method === 'POST' ? await b.post(path) : await b.get(path);
        expect(res.status, `${route.method} ${route.path}`).toBe(404);
        expect(await res.text(), `${route.method} ${route.path}`).toBe(notFound);
      }
      expect((await openings()).length).toBe(before);
    });
  }
});

describe('opening an agreement', () => {
  it('a GET on the open address opens nothing and writes no row', async () => {
    const before = (await openings()).length;
    const res = await adminB.get(openPath(id));
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain('A booking page and a price list.');
    expect((await openings()).length).toBe(before);
  });

  it('a POST writes exactly one opening, then shows the details read-only', async () => {
    const before = await openings();
    const res = await adminB.post(openPath(id));
    expect(res.status).toBe(200);
    const after = await openings();
    expect(after).toHaveLength(before.length + 1);
    const row = after.at(-1);
    expect(row).toMatchObject({ who_id: adminId, who_kind: 'admin' });

    const html = mainOf(await res.text());
    expect(html).toContain(shown(t, 'opened_notice', formatMoment(row.opened_at, env)));
    expect(html).toContain('A booking page and a price list.');
    expect(html).toContain('R$ 8,400.00');
    expect(section(html, 'entries')).toContain('560.00');
    expect(section(html, 'reports')).toContain('13,300.00');
    expect(changes(section(html, 'waiting')).goods_units).toEqual({ was: '66', becomes: '70' });
    // No form, no button, no link to change it.
    expect(html).not.toContain('<form');
    expect(html).not.toContain('<button');
    expect(html).not.toContain(`/agreements/${id}/change`);
  });

  it('every POST is a new opening', async () => {
    const before = (await openings()).length;
    await adminB.post(openPath(id));
    await adminB.post(openPath(id));
    expect((await openings()).length).toBe(before + 2);
  });

  it('the two people aren\'t shown the opening; the admin\'s page lists it, with who and when', async () => {
    const row = (await openings()).at(-1);
    for (const b of [parties.provider, parties.client]) {
      const html = await (await b.get(`/agreements/${id}`)).text();
      expect(html).not.toContain('Teglin');
      expect(section(html, 'openings')).toBe('');
    }
    const list = await (await adminB.get('/admin')).text();
    // A row of the openings table: whose agreement, who opened it, when.
    expect(rowsOf(section(list, 'openings'), 'data-opening')).toContainEqual({
      agreement: t('between', { provider: 'Plimby', client: 'Vostra' }), who: 'Teglin', when: t('opening_when', formatMoment(row.opened_at, env)),
    });
  });

  it('the admin never gets the original', async () => {
    const html = await (await adminB.post(openPath(id))).text();
    expect(html).not.toContain(`/agreements/${id}/original`);
    expect(html).not.toContain('original.pdf');
    expect((await adminB.get(`/agreements/${id}/original`)).status).toBe(404);
  });

  it('an agreement that doesn\'t exist gives the not-found page and records nothing', async () => {
    const total = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM opening').first()).n;
    const before = await total();
    expect((await adminB.post(openPath(id + 1000))).status).toBe(404);
    expect((await adminB.post('/admin/agreements/not-a-number/open')).status).toBe(404);
    expect(await total()).toBe(before);
  });

  it('passes the openings check: the details reach the admin only with an opening row', async () => {
    const readPath = async (db, { agreementId }) => {
      const res = await adminB.post(openPath(agreementId));
      return res.status === 200 ? res.text() : null;
    };
    await assertReadLeavesOpening(env.DB, { personId: adminId, agreementId: id, whoKind: 'admin' }, readPath);
  });
});

describe('the admin\'s own agreement', () => {
  it('links to their normal page, and opening it records nothing', async () => {
    // The admin signed up as a provider, so they can have an agreement of their own.
    await adminB.post('/invite', { email: 'brenna@example.test', kind: 'client' });
    const client = browser(env);
    await client.post('/invitation', { token: tokenOf(log.linkFor('brenna@example.test')), first_name: 'Brenna', last_name: 'Quoddle' });
    await client.post('/terms');
    const clientId = (await findByEmail(env.DB, 'brenna@example.test')).id;
    const own = await agreementInForce({ provider: adminB, client, clientId });

    const html = await (await adminB.get('/admin')).text();
    expect(html).toContain(`href="/agreements/${own}"`);
    expect(html).not.toContain(`action="${openPath(own)}"`);

    const res = await adminB.post(openPath(own));
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe(`/agreements/${own}`);
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM opening WHERE agreement_id = ?').bind(own).first()).n;
    expect(n).toBe(0);
  });
});
