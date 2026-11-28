// An agreement signed outside the system: it needs its original; its page says it was
// signed outside on that date and never calls the confirmations made here signatures;
// the original downloads for the two people only; and the rules listed are the ones
// that came into force after the outside date.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, signUpAndIn, browser, ADMIN_EMAIL, shown } from '../helpers/worker.js';
import {
  providerAndClient, formWithOriginal, idFrom, sign, section,
} from '../helpers/agreements.js';
import { words, rules } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';
import { formatDate, today } from '../../src/pages/format.js';

const t = words('agreements');
const OUTSIDE_ON = '2026-11-14';

let env, dispose, log, p, id;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  p = await providerAndClient(env, log);
});
afterAll(async () => { log.stop(); await dispose(); });

describe('signed outside the system', () => {
  it('needs the original attached, and an original needs the date', async () => {
    let res = await p.provider.post('/agreements', formWithOriginal(p.clientId, { signed_outside_on: OUTSIDE_ON }, null));
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(escapeHtml(t('error_original_missing')));
    res = await p.provider.post('/agreements', formWithOriginal(p.clientId, {}));
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(escapeHtml(t('error_original_without_date')));
    res = await p.provider.post('/agreements', formWithOriginal(p.clientId, { signed_outside_on: '2999-01-01' }));
    expect(res.status).toBe(400);
  });

  it('is saved with its original', async () => {
    const res = await p.provider.post('/agreements', formWithOriginal(p.clientId, { signed_outside_on: OUTSIDE_ON }));
    expect(res.status).toBe(303);
    id = idFrom(res);
    const row = await env.DB.prepare('SELECT signed_outside_on, original_file, signed_on FROM agreement WHERE id = ?').bind(id).first();
    expect(row.signed_outside_on).toBe(OUTSIDE_ON);
    expect(row.original_file).toBeTruthy();
    expect(row.signed_on).toBeNull();
    expect(await (await p.client.get('/agreements')).text()).toContain(t('state_waiting_outside'));
  });

  it('still needs both people to confirm it here, worded as recorded and confirmed', async () => {
    let html = await (await p.provider.get(`/agreements/${id}`)).text();
    expect(html).toContain(t('outside_note', { date: formatDate(OUTSIDE_ON) }));
    expect(html).toContain(t('record_button'));
    expect(html).not.toContain(t('sign_button'));
    await sign(p.provider, id);
    html = await (await p.client.get(`/agreements/${id}`)).text();
    expect(html).toContain(t('confirm_button'));
    expect(html).toContain(t('none_in_force'));
    await sign(p.client, id);

    html = await (await p.client.get(`/agreements/${id}`)).text();
    const inForce = section(html, 'in-force');
    const date = formatDate(today(env), env);
    expect(inForce).toContain(shown(t, 'recorded_by', { name: 'Plimby', date }));
    expect(inForce).toContain(shown(t, 'confirmed_by', { name: 'Vostra', date }));
    // The page never shows a signature that wasn't made in the system.
    for (const n of ['Plimby', 'Vostra']) expect(html).not.toContain(shown(t, 'signed_by', { name: n, date }));
    expect(html).not.toContain(`<h3>${t('signatures_title')}</h3>`);
  });

  it('its signed_on is the outside date, and the rules after that date are listed', async () => {
    const row = await env.DB.prepare('SELECT signed_on FROM agreement WHERE id = ?').bind(id).first();
    expect(row.signed_on).toBe(OUTSIDE_ON);
    const listed = section(await (await p.provider.get(`/agreements/${id}`)).text(), 'rules').replace(/<[^>]+>/g, '');
    const after = rules().filter((r) => r.date > OUTSIDE_ON);
    const before = rules().filter((r) => r.date <= OUTSIDE_ON);
    expect(after.length).toBeGreaterThan(0);
    const plain = (r) => escapeHtml(r.shown.replace(/\*\*|`/g, ''));
    for (const r of after) expect(listed).toContain(plain(r));
    for (const r of before) expect(listed).not.toContain(plain(r));
  });

  it('the original downloads for the two people and for no one else', async () => {
    for (const b of [p.provider, p.client]) {
      const res = await b.get(`/agreements/${id}/original`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-disposition')).toContain('attachment');
      expect(await res.text()).toBe('made-up original');
    }
    const others = [
      (await providerAndClient(env, log, { providerFirst: 'Marnox', clientFirst: 'Quillet' })).provider,
      await signUpAndIn(env, log, { first: 'Teglin', last: 'Snorkelby', email: ADMIN_EMAIL }),
      browser(env),
    ];
    for (const b of others) {
      const res = await b.get(`/agreements/${id}/original`);
      expect(res.status).toBe(404);
      expect(await res.text()).not.toContain('made-up original');
    }
  });

  it('a later change is signed, not confirmed', async () => {
    await p.client.post(`/agreements/${id}/change`, (await import('../helpers/agreements.js')).termsForm({ goods_units: '70' }));
    await sign(p.client, id);
    const page = await (await p.provider.get(`/agreements/${id}`)).text();
    expect(section(page, 'waiting')).toContain('Signed by Vostra');
    expect(section(page, 'next')).toContain(t('sign_button'));
  });
});
