// The top menu (B5): Docs is reachable from every page, signed in or not.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, browser, captureLog, signUpAndIn, ADMIN_EMAIL } from '../helpers/worker.js';

let env, dispose, log;
beforeAll(async () => { ({ env, dispose } = await setup()); log = captureLog(); });
afterAll(async () => { log.stop(); await dispose(); });

const menuOf = (html) => html.match(/<nav class="vc-nav"[^>]*>([^]*?)<\/nav>/)?.[1] ?? '';

describe('the top menu', () => {
  it('shows Docs to a visitor, after Providers', async () => {
    const menu = menuOf(await (await browser(env).get('/')).text());
    expect(menu).toContain('href="/docs"');
    expect(menu.indexOf('href="/providers"')).toBeLessThan(menu.indexOf('href="/docs"'));
  });

  it('shows Docs to a signed-in person, just before Sign out', async () => {
    const [local, domain] = ADMIN_EMAIL.split('@');
    const b = await signUpAndIn(env, log, { first: 'Thessaly', email: `${local}+menu@${domain}` });
    const menu = menuOf(await (await b.get('/me')).text());
    expect(menu).toContain('href="/docs"');
    expect(menu.indexOf('href="/docs"')).toBeLessThan(menu.indexOf('action="/sign-out"'));
  });

  it('marks Docs as the current page on /docs', async () => {
    const res = await browser(env).get('/docs');
    expect(res.status).toBe(200);
    expect(menuOf(await res.text())).toMatch(/aria-current="page"[^>]*href="\/docs"|href="\/docs"[^>]*aria-current="page"/);
  });
});
