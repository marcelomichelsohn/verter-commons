// The next step on the agreement's page, for each person: the provider signs first and
// then gets the link to send; the client is told to contact the provider and can propose
// a change before signing; a change before the first signatures is a new version, and
// both sign it. Names and amounts are made up.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, shown } from '../helpers/worker.js';
import {
  providerAndClient, writeAgreement, termsForm, section, sign, changes,
} from '../helpers/agreements.js';
import { words } from '../../src/commons.js';

const t = words('agreements');

let env, dispose, log, p, id;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  p = await providerAndClient(env, log);
  id = await writeAgreement(p.provider, p.clientId);
});
afterAll(async () => { log.stop(); await dispose(); });

const next = async (b) => section(await (await b.get(`/agreements/${id}`)).text(), 'next');

describe('what happens next', () => {
  it('the provider is asked to sign first; the client waits for that', async () => {
    expect(await next(p.provider)).toContain(shown(t, 'next_provider_sign'));
    const client = await next(p.client);
    expect(client).toContain(shown(t, 'next_client_wait_provider', { provider: 'Plimby' }));
    expect(client).not.toContain(t('sign_button'));
    const res = await p.client.post(`/agreements/${id}/sign`, { version_id: String((await env.DB.prepare('SELECT id FROM agreement_version WHERE agreement_id = ?').bind(id).first()).id) });
    expect(res.status).toBe(409);
  });

  it('once the provider signs, the provider gets the link to send; the system sends nothing', async () => {
    const sent = log.count?.() ?? null;
    await sign(p.provider, id);
    const html = await next(p.provider);
    expect(html).toContain(shown(t, 'next_tell_client', { client: 'Vostra' }));
    expect(html).toContain(`/agreements/${id}"`);
    expect(html).toContain(t('copy_link_button'));
    if (sent !== null) expect(log.count()).toBe(sent);
  });

  it('the client is told to contact the provider, and can sign or propose a change', async () => {
    const html = await next(p.client);
    expect(html).toContain(shown(t, 'next_client_sign', { provider: 'Plimby' }));
    expect(html).toContain(t('sign_button'));
    expect(html).toContain(`/agreements/${id}/change`);
  });

  it('a change before the first signatures is a new version: what changed shows, and both sign it', async () => {
    const res = await p.client.post(`/agreements/${id}/change`, termsForm({ share_pay_day: '20' }));
    expect(res.status).toBe(303);
    const waiting = section(await (await p.provider.get(`/agreements/${id}`)).text(), 'waiting');
    expect(changes(waiting).share_pay_day).toEqual({ was: '15', becomes: '20' });
    expect(await next(p.provider)).toContain(t('sign_button'));
    await sign(p.provider, id);
    await sign(p.client, id);
    const v = await env.DB.prepare('SELECT * FROM agreement_version WHERE agreement_id = ? ORDER BY version DESC').bind(id).first();
    expect(v.version).toBe(2);
    const html = await (await p.client.get(`/agreements/${id}`)).text();
    expect(section(html, 'next')).toBe('');
    expect(section(html, 'history')).toContain(t('history_replaced'));
  });
});

describe('what is open on the page', () => {
  it('the terms in force, the later rules and the versions sit closed under their headings', async () => {
    const html = await (await p.client.get(`/agreements/${id}`)).text();
    // What was paid sits closed too: signing is the action on this page (Marcelo, 27/11);
    // the payments page shows the figures open.
    for (const key of ['in-force', 'rules', 'history', 'paid']) {
      const part = section(html, key);
      expect(part, key).toMatch(/^<section id="[a-z-]+">\s*<details><summary class="k acc-b">/);
      expect(part, key).not.toContain('<details open');
    }
  });
});

describe('a refused save', () => {
  it('lists each refusal as a link to its line, and marks the line', async () => {
    const res = await p.provider.post('/agreements', { client_id: String(p.clientId), ...termsForm({ baseline: '', end_date: '' }) });
    expect(res.status).toBe(400);
    const html = await res.text();
    expect(html).toContain('href="#f-baseline"');
    expect(html).toContain('href="#f-end-date"');
    expect(html).toMatch(/id="f-baseline"[^>]*aria-invalid="true"/);
    // The list comes in the order of the form: the baseline before the end date.
    expect(html.indexOf('href="#f-baseline"')).toBeLessThan(html.indexOf('href="#f-end-date"'));
  });
});
