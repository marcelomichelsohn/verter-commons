// The top of every page (Marcelo, 28/11): the menu holds only the places of the site; the
// name on the left goes home; the corner on the right holds Documentation and, for a
// person signed in, their circle, which opens their settings (where they sign out).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, browser, captureLog, signUpAndIn, ADMIN_EMAIL } from '../helpers/worker.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';

const common = words('common');
let env, dispose, log;
beforeAll(async () => { ({ env, dispose } = await setup()); log = captureLog(); });
afterAll(async () => { log.stop(); await dispose(); });

const menuOf = (html) => html.match(/<nav class="vc-nav"[^>]*>([^]*?)<\/nav>/)?.[1] ?? '';
const cornerOf = (html) => html.match(/<div class="vc-corner">([^]*?)<\/div>\n<\/header>/)?.[1] ?? '';
const hrefs = (part) => [...part.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

describe('the top of the page', () => {
  it('a visitor: Hire help and Sign up in the menu; Documentation and Sign in in the corner', async () => {
    const html = await (await browser(env).get('/')).text();
    expect(hrefs(menuOf(html))).toEqual(['/providers', '/sign-up']);
    expect(hrefs(cornerOf(html))).toEqual(['/docs', '/sign-in']);
    expect(menuOf(html)).toContain(escapeHtml(common('nav_providers')));
    expect(html).toContain('<a class="vc-brand" href="/">');
  });

  it('signed in: no Home, Invite, Documentation or Sign out in the menu; the circle opens Settings', async () => {
    const [local, domain] = ADMIN_EMAIL.split('@');
    const b = await signUpAndIn(env, log, { first: 'Thessaly', email: `${local}+menu@${domain}` });
    const html = await (await b.get('/me')).text();
    const menu = menuOf(html);
    expect(hrefs(menu)).toEqual(['/me', '/agreements', '/marketplace', '/messages', '/providers']);
    expect(menu).not.toContain('/sign-out');
    expect(hrefs(cornerOf(html))).toEqual(['/docs', '/settings']);
    expect(cornerOf(html)).toContain('<span class="av vc-av">T</span>');
    // Inviting lives on your own page now.
    expect(html).toContain('href="/invite"');
    expect(html).not.toContain('action="/sign-out"');
  });

  it('marks Settings as current on the settings page', async () => {
    const [local, domain] = ADMIN_EMAIL.split('@');
    const b = await signUpAndIn(env, log, { first: 'Wren', email: `${local}+menu2@${domain}` });
    const html = await (await b.get('/settings')).text();
    expect(cornerOf(html)).toMatch(/href="\/settings"[^>]*aria-current="page"/);
    expect(html).toContain('action="/sign-out"');
  });
});
