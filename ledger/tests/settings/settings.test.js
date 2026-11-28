// Settings (Marcelo, 28/11): your picture, the email you sign in with, signing out.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, browser, captureLog, signUpAndIn, pathOf, shown } from '../helpers/worker.js';
import { words } from '../../src/commons.js';

const t = words('accounts');
let env, dispose, log;
beforeAll(async () => { ({ env, dispose } = await setup()); log = captureLog(); });
afterAll(async () => { log.stop(); await dispose(); });

const photo = (type = 'image/png', bytes = 'made-up picture bytes') => {
  const fd = new FormData();
  fd.append('picture', new File([bytes], 'me.png', { type }));
  return fd;
};
const emailOf = async (first) => (await env.DB.prepare('SELECT email FROM person WHERE first_name = ?').bind(first).first()).email;

describe('the settings page', () => {
  it('is only for someone signed in', async () => {
    const res = await browser(env).get('/settings');
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/sign-in');
  });

  it('shows the three plates and the email you sign in with', async () => {
    const b = await signUpAndIn(env, log, { first: 'Plimby', email: 'plimby@example.test' });
    const html = await (await b.get('/settings')).text();
    for (const plate of ['picture', 'email', 'sign-out']) expect(html).toContain(`data-plate="${plate}"`);
    expect(html).toContain('<b data-email>plimby@example.test</b>');
  });
});

describe('your picture', () => {
  it('is saved, shown in your circle, served only to you, and removed', async () => {
    const b = await signUpAndIn(env, log, { first: 'Vostra', email: 'vostra@example.test' });
    const saved = await b.post('/settings/picture', photo());
    expect(saved.status).toBe(303);
    expect(saved.headers.get('Location')).toBe('/settings?done=picture');
    const page = await (await b.get('/me')).text();
    expect(page).toMatch(/<a class="vc-me" href="\/settings"[^>]*><span class="av vc-av"><img src="\/settings\/picture\?v=/);
    const pic = await b.get('/settings/picture');
    expect(pic.headers.get('content-type')).toBe('image/png');
    expect(await pic.text()).toBe('made-up picture bytes');
    // Nobody else can fetch it: the address always means "my own picture".
    const other = await signUpAndIn(env, log, { first: 'Quillo', email: 'quillo@example.test' });
    expect((await other.get('/settings/picture')).status).toBe(404);
    expect((await browser(env).get('/settings/picture')).status).toBe(303);

    const { picture_key: key } = await env.DB.prepare('SELECT picture_key FROM person WHERE first_name = ?').bind('Vostra').first();
    expect((await b.post('/settings/picture/remove')).headers.get('Location')).toBe('/settings?done=removed');
    expect(await env.FILES.get(key)).toBeNull();
    expect(await (await b.get('/me')).text()).toContain('<span class="av vc-av">V</span>');
  });

  it('refuses a file that is not a picture, or too big', async () => {
    const b = await signUpAndIn(env, log, { first: 'Ressa', email: 'ressa@example.test' });
    const wrong = await b.post('/settings/picture', photo('text/plain'));
    expect(wrong.status).toBe(400);
    expect(await wrong.text()).toContain(shown(t, 'settings_picture_type'));
    const big = await b.post('/settings/picture', photo('image/png', 'x'.repeat(5 * 1024 * 1024 + 1)));
    expect(big.status).toBe(400);
  });
});

describe('changing your email', () => {
  it('changes only when the link sent to the new address is opened', async () => {
    const b = await signUpAndIn(env, log, { first: 'Ilka', email: 'ilka@example.test' });
    const asked = await b.post('/settings/email', { email: 'Ilka.New@Example.test' });
    expect(asked.headers.get('Location')).toBe('/settings?done=sent');
    expect(await emailOf('Ilka')).toBe('ilka@example.test');
    const link = log.linkFor('ilka.new@example.test');
    const opened = await browser(env).get(pathOf(link));
    expect(opened.status).toBe(200);
    expect(await opened.text()).toContain(shown(t, 'email_change_done', { email: 'ilka.new@example.test' }));
    expect(await emailOf('Ilka')).toBe('ilka.new@example.test');
    // The link works once.
    expect((await browser(env).get(pathOf(link))).status).toBe(400);
    // The new email signs in; the old one is no account any more.
    await browser(env).post('/sign-in', { email: 'ilka.new@example.test' });
    expect(log.linkFor('ilka.new@example.test')).toContain('/sign-in/link?token=');
  });

  it('sends nothing to an address that already has an account, and the page reads the same', async () => {
    await signUpAndIn(env, log, { first: 'Toma', email: 'toma@example.test' });
    const b = await signUpAndIn(env, log, { first: 'Brenn', email: 'brenn@example.test' });
    const before = log.lines().length;
    const asked = await b.post('/settings/email', { email: 'toma@example.test' });
    expect(asked.headers.get('Location')).toBe('/settings?done=sent');
    expect(log.lines().length).toBe(before);
    expect(await emailOf('Brenn')).toBe('brenn@example.test');
  });

  it('refuses the same email and an incomplete one; at most three links an hour', async () => {
    const b = await signUpAndIn(env, log, { first: 'Juno', email: 'juno@example.test' });
    expect((await b.post('/settings/email', { email: 'juno@example.test' })).status).toBe(400);
    expect((await b.post('/settings/email', { email: 'juno@' })).status).toBe(400);
    for (const n of [1, 2, 3]) await b.post('/settings/email', { email: `juno${n}@example.test` });
    const before = log.lines().length;
    await b.post('/settings/email', { email: 'juno4@example.test' });
    expect(log.lines().length).toBe(before);
  });

  it('a link for an address someone took meanwhile changes nothing', async () => {
    const b = await signUpAndIn(env, log, { first: 'Pell', email: 'pell@example.test' });
    await b.post('/settings/email', { email: 'saffi@example.test' });
    const link = log.linkFor('saffi@example.test');
    await signUpAndIn(env, log, { first: 'Saffi', email: 'saffi@example.test' });
    const opened = await browser(env).get(pathOf(link));
    expect(opened.status).toBe(400);
    expect(await emailOf('Pell')).toBe('pell@example.test');
  });
});

describe('signing out', () => {
  it('lives on the settings page and ends the session', async () => {
    const b = await signUpAndIn(env, log, { first: 'Wren', email: 'wren@example.test' });
    expect(await (await b.get('/settings')).text()).toContain('action="/sign-out"');
    await b.post('/sign-out');
    expect((await b.get('/settings')).status).toBe(303);
  });
});
