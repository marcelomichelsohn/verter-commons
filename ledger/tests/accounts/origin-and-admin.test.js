import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { setup, browser, captureLog, tokenOf, signUpAndIn, ADMIN_EMAIL } from '../helpers/worker.js';
import { person } from '../helpers/fixtures.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';

let db, env, dispose, log;
beforeEach(async () => { ({ db, env, dispose } = await setup()); log = captureLog(); });
afterEach(async () => { log.stop(); await dispose(); });

const personByEmail = (email) => db.prepare('SELECT * FROM person WHERE email = ?').bind(email).first();
const form = { first_name: 'Plimby', last_name: 'Ploffington', email: 'plimby@example.test' };

describe('a POST from another site is refused', () => {
  it('with another Origin', async () => {
    const res = await browser(env).post('/sign-up', form, { origin: 'https://other.example.test' });
    expect(res.status).toBe(403);
    expect(await res.text()).toContain(escapeHtml(words('common')('cross_site_text')));
    expect(await personByEmail(form.email)).toBeNull();
    expect(log.lines()).toHaveLength(0);
  });

  it('with no Origin at all', async () => {
    const res = await browser(env).post('/sign-up', form, { origin: null });
    expect(res.status).toBe(403);
    expect(await personByEmail(form.email)).toBeNull();
  });

  it('even for a signed-in person', async () => {
    const b = await signUpAndIn(env, log, { email: form.email });
    const res = await b.post('/invite', { email: 'vostra@example.test', kind: 'client' }, { origin: 'https://other.example.test' });
    expect(res.status).toBe(403);
    expect((await db.prepare('SELECT COUNT(*) AS n FROM invitation').first()).n).toBe(0);
  });
});

describe('the admin', () => {
  it('the admin email gets the flag when the account is made, and a line on their page', async () => {
    const b = await signUpAndIn(env, log, { email: ADMIN_EMAIL, first: 'Teglin', last: 'Snorkelby' });
    expect((await personByEmail(ADMIN_EMAIL)).is_admin).toBe(1);
    expect(await (await b.get('/me')).text()).toContain("You are this ledger&#39;s admin.");
  });

  it('an account made before ADMIN_EMAIL was set gets the flag at sign-in', async () => {
    await person(db, { first_name: 'Teglin', email: ADMIN_EMAIL, is_provider: 1, is_admin: 0 });
    await browser(env).post('/sign-in', { email: ADMIN_EMAIL });
    await browser(env).post('/sign-in/link', { token: tokenOf(log.linkFor(ADMIN_EMAIL)) });
    expect((await personByEmail(ADMIN_EMAIL)).is_admin).toBe(1);
  });

  it('nobody else gets it', async () => {
    const b = await signUpAndIn(env, log, { email: form.email });
    expect((await personByEmail(form.email)).is_admin).toBe(0);
    expect(await (await b.get('/me')).text()).not.toContain('admin');
  });
});
