import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { setup, browser, captureLog, tokenOf } from '../helpers/worker.js';
import { termsOfService, words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-label.js';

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
    const p = await db.prepare('SELECT terms_accepted_at FROM person WHERE email = ?').bind(EMAIL).first();
    expect(p.terms_accepted_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const me = await b.get('/me');
    expect(me.status).toBe(200);
    expect(await me.text()).toContain(escapeHtml(words('accounts')('me_hello', { name: 'Plimby' })));
  });

  it('anyone can read the terms without the button', async () => {
    const res = await browser(env).get('/terms');
    expect(res.status).toBe(200);
    expect(await res.text()).not.toContain('action="/terms"');
  });
});
