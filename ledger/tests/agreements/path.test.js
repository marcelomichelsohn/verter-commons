// The whole path through the pages: a provider invites a client, writes an agreement,
// both sign, the client proposes a change, and the change comes into force only when
// both sign it.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, alphaShortHtml, shown } from '../helpers/worker.js';
import {
  providerAndClient, writeAgreement, sign, termsForm, section, changes,
} from '../helpers/agreements.js';
import { words, fields } from '../../src/commons.js';
import { today, formatDate } from '../../src/pages/format.js';

const t = words('agreements');
const label = (key) => fields().find((f) => f.key === key).label;

describe('an agreement from writing to a change in force', () => {
  let env, dispose, log, p, id;
  beforeAll(async () => {
    ({ env, dispose } = await setup());
    log = captureLog();
    p = await providerAndClient(env, log);
  });
  afterAll(async () => { log.stop(); await dispose(); });

  it('the form offers the clients the provider let in, with every line of the rules file', async () => {
    const html = await (await p.provider.get('/agreements/new')).text();
    expect(html).toContain(`value="${p.clientId}"`);
    // Every line, except the ones the form works out and the ones only older agreements have.
    const asked = fields().filter((f) => !f.workedOut && !f.before);
    for (const f of asked) expect(html, f.key).toContain(f.label.replace(/'/g, '&#39;'));
    expect(html).not.toContain('name="share_cap"');
    // The lines only older agreements have are there too, in their own block
    // (tests/agreements/older-agreement.test.js).
    // Grouped under the file's headings (each the caps title of its plate), in the file's order (the last heading, for an
    // agreement signed before, is asked first, with the original).
    const headings = [...new Set(asked.filter((f) => f.key !== 'signed_outside_on').map((f) => f.section))];
    const positions = headings.map((h) => html.indexOf(`<legend class="caps">${h.replace(/'/g, '&#39;')}</legend>`));
    expect(positions.every((x) => x > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // Prefilled from the defaults.
    expect(html).toMatch(/name="share_percent" value="20"/);
    expect(html).toMatch(/name="share_counted_on" value="revenue" checked/);
    expect(html).toContain(alphaShortHtml());
  });

  it('writing it leaves it waiting for both signatures, with nothing in force', async () => {
    id = await writeAgreement(p.provider, p.clientId);
    const html = await (await p.client.get(`/agreements/${id}`)).text();
    expect(html).toContain(t('none_in_force'));
    expect(section(html, 'waiting')).toContain('A booking page and a price list.');
    const list = await (await p.client.get('/agreements')).text();
    expect(list).toContain(t('state_waiting'));
  });

  it('both sign: it is in force and signed_on is set to that day', async () => {
    await sign(p.provider, id);
    let html = await (await p.provider.get(`/agreements/${id}`)).text();
    expect(html).toContain(t('none_in_force'));
    await sign(p.client, id);
    html = await (await p.provider.get(`/agreements/${id}`)).text();
    expect(section(html, 'in-force')).toContain('A booking page and a price list.');
    expect(section(html, 'in-force')).toContain(shown(t, 'signed_by', { name: 'Vostra', date: formatDate(today(env), env) }));
    const row = await env.DB.prepare('SELECT signed_on FROM agreement WHERE id = ?').bind(id).first();
    expect(row.signed_on).toBe(today(env));
    expect(section(html, 'rules')).toContain(formatDate(today(env)));
    expect(await (await p.provider.get('/agreements')).text()).toContain(t('state_in_force'));
  });

  // The walk in tests/accounts/pages.test.js reaches these routes only with a made-up
  // id; here are the real pages.
  it('the list, the agreement and the change form carry the alpha warning', async () => {
    for (const path of ['/agreements', `/agreements/${id}`, `/agreements/${id}/change`]) {
      expect(await (await p.client.get(path)).text(), path).toContain(alphaShortHtml());
    }
  });

  it('the client proposes a change; the page shows what changes and the old version stays in force', async () => {
    const res = await p.client.post(`/agreements/${id}/change`, termsForm({ goods_units: '72', share_pay_day: '20' }));
    expect(res.status).toBe(303);
    const html = await (await p.provider.get(`/agreements/${id}`)).text();
    const waiting = section(html, 'waiting');
    expect(changes(waiting)).toMatchObject({ goods_units: { was: '66', becomes: '72' }, share_pay_day: { was: '15', becomes: '20' } });
    const day = formatDate(today(env), env);
    expect(section(html, 'in-force')).toContain(shown(t, 'version_written', { number: 1, name: 'Plimby', date: day }));
    expect(await (await p.provider.get('/agreements')).text()).toContain(t('state_change_waiting'));
    const v2 = await env.DB.prepare('SELECT diff FROM agreement_version WHERE agreement_id = ? AND version = 2').bind(id).first();
    // 72 jars instead of 66 leave less for the revenue share: 8,302.00 - 3,384.00.
    expect(JSON.parse(v2.diff)).toEqual({
      goods_units: { from: 66, to: 72 }, share_cap: { from: 520000, to: 491800 }, share_pay_day: { from: 15, to: 20 },
    });
  });

  it('only after both sign is the new version in force, and the history shows both', async () => {
    await sign(p.client, id);
    let html = await (await p.provider.get(`/agreements/${id}`)).text();
    const day = formatDate(today(env), env);
    expect(section(html, 'in-force')).toContain(shown(t, 'version_written', { number: 1, name: 'Plimby', date: day }));
    await sign(p.provider, id);
    html = await (await p.provider.get(`/agreements/${id}`)).text();
    expect(section(html, 'in-force')).toContain(shown(t, 'version_written', { number: 2, name: 'Vostra', date: day }));
    expect(section(html, 'waiting')).toBe('');
    const history = section(html, 'history');
    expect(history).toContain(shown(t, 'history_line', { number: 1, name: 'Plimby', date: day, status: t('history_replaced') }));
    expect(history).toContain(shown(t, 'history_line', { number: 2, name: 'Vostra', date: day, status: t('history_in_force') }));
  });
});

describe('a client can become a provider', () => {
  it('from their own page', async () => {
    const { env, dispose } = await setup();
    const log = captureLog();
    const p = await providerAndClient(env, log);
    let html = await (await p.client.get('/me')).text();
    expect(html).toContain(words('accounts')('me_become_provider_button'));
    expect((await p.client.get('/agreements/new')).status).toBe(403);
    await p.client.post('/me/provider');
    html = await (await p.client.get('/me')).text();
    expect(html).not.toContain(words('accounts')('me_become_provider_button'));
    expect((await p.client.get('/agreements/new')).status).toBe(200);
    log.stop();
    await dispose();
  });

  it('a provider with no clients is sent to invite one', async () => {
    const { env, dispose } = await setup();
    const log = captureLog();
    const p = await providerAndClient(env, log);
    await p.client.post('/me/provider');
    const html = await (await p.client.get('/agreements/new')).text();
    expect(html).toContain('href="/invite"');
    log.stop();
    await dispose();
  });
});
