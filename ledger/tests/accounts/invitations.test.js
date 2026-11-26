import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { setup, browser, captureLog, pathOf, tokenOf, signUpAndIn } from '../helpers/worker.js';

let db, env, dispose, log;
beforeEach(async () => { ({ db, env, dispose } = await setup()); log = captureLog(); });
afterEach(async () => { log.stop(); await dispose(); });

const PROVIDER = 'plimby@example.test';
const CLIENT = 'vostra@example.test';
const personByEmail = (email) => db.prepare('SELECT * FROM person WHERE email = ?').bind(email).first();
const count = async () => (await db.prepare('SELECT COUNT(*) AS n FROM person').first()).n;

describe('invitations', () => {
  it('a client can not sign up without an invitation', async () => {
    // The sign-up form makes providers only, whatever else is posted.
    await browser(env).post('/sign-up', { first_name: 'Vostra', last_name: 'Grumblewick', email: CLIENT, kind: 'client', is_client: '1' });
    expect(await personByEmail(CLIENT)).toMatchObject({ is_provider: 1, is_client: 0, is_market: 0, let_in_by: null });

    // And the invitation pages refuse a link that isn't one.
    const before = await count();
    expect((await browser(env).get('/invitation')).status).toBe(400);
    expect((await browser(env).get('/invitation?token=made-up-token')).status).toBe(400);
    const res = await browser(env).post('/invitation', { token: 'made-up-token', first_name: 'Orla', last_name: 'Wexcombe' });
    expect(res.status).toBe(400);
    expect(await count()).toBe(before);
  });

  it('an invited client gets an account let in by the provider, once', async () => {
    const provider = await signUpAndIn(env, log, { email: PROVIDER });
    const sent = await provider.post('/invite', { email: CLIENT, kind: 'client' });
    expect(sent.status).toBe(200);
    expect(await sent.text()).toContain(`The invitation to ${CLIENT} is on its way.`);
    const link = log.linkFor(CLIENT);
    expect(link).toMatch(/\/invitation\?token=/);

    const client = browser(env);
    const landing = await client.get(pathOf(link));
    expect(landing.status).toBe(200);
    expect(await landing.text()).toContain('Plimby invited you to record agreements with them, as their client.');

    const joined = await client.post('/invitation', { token: tokenOf(link), first_name: 'Vostra', last_name: 'Grumblewick' });
    expect(joined.status).toBe(303);
    expect(joined.headers.get('Location')).toBe('/terms');

    const p = await personByEmail(PROVIDER);
    const c = await personByEmail(CLIENT);
    expect(c).toMatchObject({ is_client: 1, is_provider: 0, is_market: 0, let_in_by: p.id });

    await client.post('/terms');
    const me = await (await client.get('/me')).text();
    expect(me).toContain('You were invited by Plimby.');
    expect(me).toContain('You are here as: client.');

    // The provider's page lists the invitation as accepted.
    expect(await (await provider.get('/me')).text()).toMatch(new RegExp(`${CLIENT}, as your client, sent on \\d+ \\w{3} \\d{4}: accepted on`));

    // The same link can't make a second account.
    const again = await browser(env).post('/invitation', { token: tokenOf(link), first_name: 'Orla', last_name: 'Wexcombe' });
    expect(again.status).toBe(400);
  });

  it('a marketplace invitation makes a marketplace account', async () => {
    const provider = await signUpAndIn(env, log, { email: PROVIDER });
    await provider.post('/invite', { email: 'orla@example.test', kind: 'marketplace' });
    const link = log.linkFor('orla@example.test');
    await browser(env).post('/invitation', { token: tokenOf(link), first_name: 'Orla', last_name: 'Wexcombe' });
    expect(await personByEmail('orla@example.test')).toMatchObject({ is_market: 1, is_client: 0, is_provider: 0 });
  });

  it('a waiting invitation shows as not accepted, and only providers invite', async () => {
    const provider = await signUpAndIn(env, log, { email: PROVIDER });
    await provider.post('/invite', { email: CLIENT, kind: 'client' });
    expect(await (await provider.get('/me')).text()).toContain('not accepted yet');

    const link = log.linkFor(CLIENT);
    const client = browser(env);
    await client.post('/invitation', { token: tokenOf(link), first_name: 'Vostra', last_name: 'Grumblewick' });
    await client.post('/terms');
    expect((await client.get('/invite')).status).toBe(403);
    expect((await client.post('/invite', { email: 'orla@example.test', kind: 'client' })).status).toBe(403);
    expect(log.lines().some((l) => l.includes('orla@example.test'))).toBe(false);
  });
});
