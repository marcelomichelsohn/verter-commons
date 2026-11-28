import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { setup, browser, captureLog, tokenOf, sessionFor, shown } from '../helpers/worker.js';
import { person } from '../helpers/fixtures.js';
import { termsOfService, words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';
import { termsVersion } from '../../src/accounts/terms-version.js';
import { formatDate } from '../../src/pages/format.js';

let db, env, dispose, log;
beforeEach(async () => { ({ db, env, dispose } = await setup()); log = captureLog(); });
afterEach(async () => { log.stop(); await dispose(); });

const EMAIL = 'plimby@example.test';

describe('terms first, through the pages', () => {
  it('before accepting, every other page sends you to /terms; after accepting, it opens', async () => {
    const b = browser(env);
    await b.post('/sign-up', { first_name: 'Plimby', last_name: 'Ploffington', email: EMAIL });
    await b.post('/sign-in/link', { token: tokenOf(log.linkFor(EMAIL)) });

    for (const path of ['/me', '/', '/invite', '/sign-up', '/no-such-page']) {
      const res = await b.get(path);
      expect(res.status, path).toBe(303);
      expect(res.headers.get('Location'), path).toBe('/terms');
    }

    const terms = await b.get('/terms');
    expect(terms.status).toBe(200);
    const page = await terms.text();
    expect(page).toContain('Terms of service');
    expect(page).toContain('Things will break and change.');
    expect(page).toContain('action="/terms"');
    // The terms are rendered from the file: a line from it is on the page.
    expect(page).toContain('There is no password.');
    expect(termsOfService()).toContain('There is no password.');

    const accept = await b.post('/terms');
    expect(accept.status).toBe(303);
    expect(accept.headers.get('Location')).toBe('/me');
    const p = await db.prepare('SELECT terms_accepted_at, terms_version FROM person WHERE email = ?').bind(EMAIL).first();
    expect(p.terms_accepted_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(p.terms_version).toBe(await termsVersion());

    const me = await b.get('/me');
    expect(me.status).toBe(200);
    expect(await me.text()).toContain(escapeHtml(words('accounts')('me_hello', { name: 'Plimby' })));
  });

  it('anyone can read the terms without the button', async () => {
    const res = await browser(env).get('/terms');
    expect(res.status).toBe(200);
    expect(await res.text()).not.toContain('action="/terms"');
  });

  it('when the terms changed since you accepted them, the page says so and asks again', async () => {
    const t = words('accounts');
    const ACCEPTED_AT = '2026-11-21T09:00:00.000Z';
    const id = await person(db, {
      first_name: 'Quillet', email: 'quillet@example.test', terms_accepted_at: ACCEPTED_AT, terms_version: '0123456789abcdef',
    });
    const b = browser(env);
    b.cookie = await sessionFor(db, id);

    expect((await b.get('/me')).headers.get('Location')).toBe('/terms');
    const page = await (await b.get('/terms')).text();
    expect(page).toContain(shown(t, 'terms_changed', { date: formatDate(ACCEPTED_AT, env) }));
    expect(page).toContain('action="/terms"');

    expect((await b.post('/terms')).headers.get('Location')).toBe('/me');
    const row = await db.prepare('SELECT terms_accepted_at, terms_version FROM person WHERE id = ?').bind(id).first();
    expect(row.terms_version).toBe(await termsVersion());
    expect(row.terms_accepted_at > ACCEPTED_AT).toBe(true);
    expect((await b.get('/me')).status).toBe(200);
    expect(await (await b.get('/terms')).text()).not.toContain(shown(t, 'terms_changed', { date: formatDate(ACCEPTED_AT, env) }));
  });
});
