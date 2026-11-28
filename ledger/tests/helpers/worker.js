// Drives the Worker's own fetch handler like a browser: a cookie jar, forms posted with
// this site's Origin, and the links the log path prints.
import { vi } from 'vitest';
import worker from '../../src/index.js';
import { GuardError } from '../../src/guards/index.js';
import { alphaWarning } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';
import { sha256Hex, inMinutes } from '../../src/accounts/tokens.js';
import { readFileSync } from 'node:fs';
import { freshDb } from './db.js';

export const ORIGIN = 'http://localhost:8787';
export const ADMIN_EMAIL = 'admin@example.test';

// The ledger's time zone as wrangler.toml sets it, so the tests run on the same clock.
export const LEDGER_TIMEZONE = readFileSync(new URL('../../wrangler.toml', import.meta.url), 'utf8')
  .match(/^LEDGER_TIMEZONE = "([^"]+)"$/m)[1];

// A sentence from commons/pages/ as a page shows it (escaped), for comparing with HTML.
export const shown = (t, key, vars) => escapeHtml(t(key, vars));

// A fresh database and the env the Worker sees on this machine.
export async function setup(envChanges = {}) {
  const { db, files, dispose } = await freshDb();
  const env = {
    DB: db, FILES: files, LEDGER_CURRENCY: 'BRL', LEDGER_TIMEZONE, LOCAL_PRINT_SIGNIN_LINK: '1', ADMIN_EMAIL, ...envChanges,
  };
  return { db, env, dispose };
}

// handler: what answers the requests; the Worker's own fetch unless a test stands in.
// A form given as FormData (with a file, say) is sent as multipart.
export function browser(env, { origin = ORIGIN, handler = worker.fetch } = {}) {
  let cookie = null;
  async function send(method, path, { form = null, headers = {} } = {}) {
    const h = { ...headers };
    if (cookie) h.Cookie = cookie;
    let body;
    if (form instanceof FormData) {
      body = form;
    } else if (form) {
      body = new URLSearchParams(form).toString();
      h['content-type'] = 'application/x-www-form-urlencoded';
    }
    const res = await handler(new Request(origin + path, { method, headers: h, body }), env);
    const set = res.headers.get('Set-Cookie');
    if (set) {
      const value = set.split(';')[0];
      cookie = value.endsWith('=') ? null : value;
    }
    return res;
  }
  return {
    get: (path, opts) => send('GET', path, opts),
    // Posts with this site's Origin unless the test says otherwise.
    post: (path, form = {}, { origin: from = origin, headers = {} } = {}) => send('POST', path, {
      form, headers: from === null ? headers : { Origin: from, ...headers },
    }),
    get cookie() { return cookie; },
    set cookie(v) { cookie = v; },
  };
}

// Catches what the log path prints. Call stop() when done.
export function captureLog() {
  const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
  return {
    lines: () => spy.mock.calls.map((c) => c.join(' ')),
    // The last link printed for this email.
    linkFor(email) {
      const line = this.lines().filter((l) => l.startsWith(`link for ${email}: `)).at(-1);
      if (!line) throw new Error(`no link printed for ${email}`);
      return line.slice(`link for ${email}: `.length);
    },
    stop: () => spy.mockRestore(),
  };
}

// The path and query of a printed link, to send to the Worker.
export const pathOf = (link) => { const u = new URL(link); return u.pathname + u.search; };
export const tokenOf = (link) => new URL(link).searchParams.get('token');

// A session for a person already in the database, without going through the link.
let sessions = 0;
export async function sessionFor(db, personId) {
  sessions += 1;
  const id = `test-session-${sessions}`;
  await db.prepare('INSERT INTO session (id_hash, person_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256Hex(id), personId, inMinutes(60)).run();
  return `session=${id}`;
}

// Signs a provider up through the pages and signs them in; returns the browser.
export async function signUpAndIn(env, log, { first = 'Plimby', last = 'Ploffington', email, acceptTerms = true }) {
  const b = browser(env);
  await b.post('/sign-up', { first_name: first, last_name: last, email });
  await b.post('/sign-in/link', { token: tokenOf(log.linkFor(email)) });
  if (acceptTerms) await b.post('/terms');
  return b;
}

export const alphaShortHtml = () => escapeHtml(alphaWarning().short);

// The check the terms walk runs on every page: a person without the terms must be
// sent to /terms. Throws the terms rule's GuardError otherwise.
export function assertSentToTerms(res, what) {
  if (res.status !== 303 || res.headers.get('Location') !== '/terms') {
    throw new GuardError('must-never 7', `${what} answered ${res.status} to a person who has not accepted the terms`);
  }
}
