import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { setup, browser, captureLog, pathOf, tokenOf } from '../helpers/worker.js';
import { person } from '../helpers/fixtures.js';

let db, env, dispose, log;
beforeEach(async () => { ({ db, env, dispose } = await setup()); log = captureLog(); });
afterEach(async () => { log.stop(); await dispose(); });

const EMAIL = 'plimby@example.test';

describe('signing up as a provider and signing in by a link', () => {
  it('a provider signs up, and the link comes out on the log path with only the email', async () => {
    const b = browser(env);
    const res = await b.post('/sign-up', { first_name: 'Plimby', last_name: 'Ploffington', email: EMAIL });
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/sign-in/check-your-email');

    const p = await db.prepare('SELECT * FROM person WHERE email = ?').bind(EMAIL).first();
    expect(p).toMatchObject({ first_name: 'Plimby', is_provider: 1, is_client: 0, is_market: 0, let_in_by: null });

    const lines = log.lines();
    expect(lines).toHaveLength(1);
    const link = log.linkFor(EMAIL);
    expect(lines[0]).toBe(`link for ${EMAIL}: ${link}`);
    expect(lines[0]).not.toContain('Plimby');
    expect(lines[0]).not.toContain('Ploffington');
    expect(link).toMatch(/^http:\/\/localhost:8787\/sign-in\/link\?token=/);

    // Only the hash of the token is stored.
    const row = await db.prepare('SELECT token_hash FROM sign_in_token').first();
    expect(row.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(link).not.toContain(row.token_hash);
  });

  it('opening the link signs in at once, and the link keeps working for its minutes', async () => {
    const b = browser(env);
    await b.post('/sign-up', { first_name: 'Plimby', last_name: 'Ploffington', email: EMAIL });
    const link = log.linkFor(EMAIL);

    // Opening the link signs in and goes on: to the terms first, here, since they aren't accepted.
    const first = await b.get(pathOf(link));
    expect(first.status).toBe(303);
    expect(first.headers.get('Location')).toBe('/terms');
    expect(first.headers.get('Set-Cookie')).toMatch(/^session=[^;]+; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+$/);

    // An email program that opened it first doesn't use it up: the person's own click still works.
    const again = browser(env);
    expect((await again.get(pathOf(link))).status).toBe(303);
    expect(again.cookie).not.toBeNull();
    expect((await browser(env).post('/sign-in/link', { token: tokenOf(link) })).status).toBe(303);
  });

  it('a link with part of it missing is refused', async () => {
    const b = browser(env);
    expect((await b.get('/sign-in/link?token=madeup')).status).toBe(400);
    expect((await b.get('/sign-in/link')).status).toBe(400);
    expect(b.cookie).toBeNull();
  });

  it('an expired link is refused', async () => {
    const b = browser(env);
    await b.post('/sign-up', { first_name: 'Plimby', last_name: 'Ploffington', email: EMAIL });
    const link = log.linkFor(EMAIL);
    await db.prepare("UPDATE sign_in_token SET expires_at = '2026-01-01T00:00:00.000Z'").run();
    expect((await b.get(pathOf(link))).status).toBe(400);
    expect((await b.post('/sign-in/link', { token: tokenOf(link) })).status).toBe(400);
    expect(b.cookie).toBeNull();
  });

  it('signing in sends a link only to an email with an account, and the page reads the same', async () => {
    await person(db, { first_name: 'Vostra', email: 'vostra@example.test', is_provider: 1 });
    const known = await browser(env).post('/sign-in', { email: 'Vostra@Example.test ' });
    const unknown = await browser(env).post('/sign-in', { email: 'nobody@example.test' });
    expect(known.headers.get('Location')).toBe('/sign-in/check-your-email');
    expect(unknown.headers.get('Location')).toBe('/sign-in/check-your-email');
    expect(log.lines()).toHaveLength(1);
    expect(log.linkFor('vostra@example.test')).toContain('/sign-in/link?token=');
  });

  it('asking again and again sends at most three links in fifteen minutes, and the page reads the same', async () => {
    await person(db, { first_name: 'Vostra', email: 'vostra@example.test', is_provider: 1 });
    for (let i = 0; i < 5; i++) {
      const res = await browser(env).post('/sign-in', { email: 'vostra@example.test' });
      expect(res.headers.get('Location')).toBe('/sign-in/check-your-email');
    }
    expect(log.lines()).toHaveLength(3);
    // Once the older links are past the window, a new one goes out.
    await db.prepare("UPDATE sign_in_token SET created_at = '2026-01-01T00:00:00.000Z'").run();
    await browser(env).post('/sign-in', { email: 'vostra@example.test' });
    expect(log.lines()).toHaveLength(4);
  });

  it('the cookie is Secure over https', async () => {
    const secureEnv = { ...env, LOCAL_PRINT_SIGNIN_LINK: '', RESEND_API_KEY: 'not-a-real-key', MAIL_FROM: 'ledger@example.test' };
    await person(db, { first_name: 'Vostra', email: 'vostra@example.test', is_provider: 1 });
    const { issueSignInLink } = await import('../../src/accounts/links.js');
    const link = await issueSignInLink(db, 'https://ledger.example.test', 'vostra@example.test');
    const b = browser(secureEnv, { origin: 'https://ledger.example.test' });
    const res = await b.post('/sign-in/link', { token: tokenOf(link) });
    expect(res.headers.get('Set-Cookie')).toMatch(/; Secure$/);
  });

  it('signing out ends the session', async () => {
    const b = browser(env);
    await b.post('/sign-up', { first_name: 'Plimby', last_name: 'Ploffington', email: EMAIL });
    await b.post('/sign-in/link', { token: tokenOf(log.linkFor(EMAIL)) });
    const stolen = b.cookie;
    // Signing out works before the terms too.
    const out = await b.post('/sign-out');
    expect(out.status).toBe(303);
    expect(b.cookie).toBeNull();
    const other = browser(env);
    other.cookie = stolen;
    expect((await other.get('/me')).headers.get('Location')).toBe('/sign-in');
  });
});
