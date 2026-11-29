import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ROUTES } from '../../src/routes/index.js';
import {
  PAGE_FILES, DRAWER_FILES, parsePageWords, words, alphaWarning, drawers, homepageIntro,
} from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';
import {
  setup, browser, captureLog, sessionFor, alphaShortHtml, signUpAndIn,
} from '../helpers/worker.js';
import { person } from '../helpers/fixtures.js';

const COMMONS = fileURLToPath(new URL('../../../commons/', import.meta.url));
const mdIn = (dir) => readdirSync(COMMONS + dir).filter((f) => f.endsWith('.md')).sort();

describe('every page carries the alpha warning\'s short line', () => {
  let db, env, dispose, log;
  beforeAll(async () => { ({ db, env, dispose } = await setup()); log = captureLog(); });
  afterAll(async () => { log.stop(); await dispose(); });

  it('signed out, signed in, and on the not-found page', async () => {
    const out = browser(env);
    const signedIn = await signUpAndIn(env, log, { email: 'plimby@example.test' });
    const paths = [...new Set(ROUTES.filter((r) => r.method === 'GET').map((r) => r.path)), '/no-such-page'];
    let pages = 0;
    for (const b of [out, signedIn]) {
      for (const path of paths) {
        const res = await b.get(path);
        if (res.status === 303) continue; // a redirect has no page
        if (res.headers.get('content-disposition')?.startsWith('attachment')) continue; // a file to save, not a page
        expect(res.headers.get('content-type'), path).toContain('text/html');
        expect(await res.text(), path).toContain(alphaShortHtml());
        pages += 1;
      }
    }
    expect(pages).toBeGreaterThan(paths.length);
  });

  it('the not-found page uses the words from commons', async () => {
    const res = await browser(env).get('/no-such-page');
    expect(res.status).toBe(404);
    expect(await res.text()).toContain(words('common')('not_found_title'));
  });
});

describe('the homepage and the Docs page', () => {
  let env, dispose;
  beforeAll(async () => ({ env, dispose } = await setup()));
  afterAll(() => dispose());

  it('the homepage shows the name, one main button to sign up, and leads to the Docs page', async () => {
    const html = await (await browser(env).get('/')).text();
    // The name is read where the page reads it: the # heading of commons/homepage/intro.md,
    // or the site's name in commons/pages/common.md when that file has no heading.
    const name = homepageIntro().match(/^# (.*)\n/)?.[1].trim() ?? words('common')('site_name');
    expect(html).toContain(`<h1 class="name" aria-label="${escapeHtml(name)}">`);
    expect(html).toContain('href="/sign-up"');
    expect(html).toContain('href="/docs"');
    expect(html).not.toContain('<summary class="k acc-b">'); // no drawers: they live on /docs
  });

  it('the Docs page shows the drawers with the rules files they name', async () => {
    const html = await (await browser(env).get('/docs')).text();
    for (const d of drawers()) expect(html).toMatch(new RegExp(`<summary class="k acc-b">[^]*?<h2>${d.title}</h2>`));
    expect(html).toContain('What never happens');
    expect(html).toContain('No one other than the two people in an agreement can open it');
  });
});

describe('a made-up person is printed by first name, with no tag', () => {
  it('on their own page', async () => {
    const { db, env, dispose } = await setup();
    const id = await person(db, { first_name: 'Plimby', email: 'plimby@example.test', is_provider: 1, made_up: 1 });
    const b = browser(env);
    b.cookie = await sessionFor(db, id);
    const html = await (await b.get('/me')).text();
    expect(html).toContain('Plimby');
    expect(html).not.toContain('made-up-label');
    await dispose();
  });
});

describe('the words files', () => {
  it('every file in commons/pages/ is registered, and every drawer', () => {
    expect(Object.keys(PAGE_FILES).sort()).toEqual(mdIn('pages/'));
    expect(Object.keys(DRAWER_FILES).sort()).toEqual(mdIn('docs/'));
  });

  it('a missing key or a missing value throws', () => {
    expect(() => words('accounts')('no_such_key')).toThrow(/missing key/);
    expect(() => words('accounts')('check_text')).toThrow(/needs a value for \{minutes\}/);
    expect(() => parsePageWords('- key: no backticks', 'x.md')).toThrow(/expected/);
    expect(() => parsePageWords('- `a`: one\n- `a`: two', 'x.md')).toThrow(/twice/);
  });

  it('the alpha warning\'s short form is the line after the note', () => {
    expect(alphaWarning().short).toMatch(/^This is an alpha test/);
  });
});

describe('the ledger\'s front door and who sees the agreement links', () => {
  let db, env, dispose, log;
  beforeAll(async () => { ({ db, env, dispose } = await setup()); log = captureLog(); });
  afterAll(async () => { log.stop(); await dispose(); });

  it('/ledger sends a signed-out visitor to sign in, and a signed-in person to their page', async () => {
    const out = await browser(env).get('/ledger');
    expect(out.status).toBe(303);
    expect(out.headers.get('Location')).toMatch(/^\/sign-in/);
    const b = await signUpAndIn(env, log, { email: 'door@example.test' });
    const res = await b.get('/ledger');
    expect(res.status).toBe(303);
    expect(res.headers.get('Location')).toBe('/me');
  });

  it('a provider or a client sees the agreement links; someone only in the marketplace does not', async () => {
    const t = words('accounts');
    const linkText = t('me_agreements_link');
    for (const [fields, shows] of [
      [{ first_name: 'Vostra', is_provider: 1 }, true],
      [{ first_name: 'Quillon', is_client: 1 }, true],
      [{ first_name: 'Marrow', is_market: 1 }, false],
    ]) {
      const id = await person(db, fields);
      const b = browser(env);
      b.cookie = await sessionFor(db, id);
      const html = await (await b.get('/me')).text();
      expect(html.includes('href="/agreements"'), fields.first_name).toBe(shows);
      expect(html.includes(linkText), fields.first_name).toBe(shows);
    }
  });
});
