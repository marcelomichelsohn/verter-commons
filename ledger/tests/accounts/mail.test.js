// The email path, with fetch stubbed: nothing here reaches Resend.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setup, browser, captureLog, tokenOf } from '../helpers/worker.js';
import { sendMail, RESEND_URL } from '../../src/mail.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';
import { SIGN_IN_MINUTES } from '../../src/accounts/links.js';

const t = words('accounts');

const MAIL = { RESEND_API_KEY: 'not-a-real-key', MAIL_FROM: 'Ledger <ledger@example.test>' };

let db, env, dispose, log, calls;
beforeEach(async () => {
  // No print flag: links go by email.
  ({ db, env, dispose } = await setup({ LOCAL_PRINT_SIGNIN_LINK: undefined }));
  log = captureLog();
  calls = [];
});
afterEach(async () => { vi.unstubAllGlobals(); log.stop(); await dispose(); });

const stubFetch = (status = 200) => vi.stubGlobal('fetch', vi.fn(async (url, init) => {
  calls.push({ url, init });
  return new Response(JSON.stringify(status === 200 ? { id: 'made-up-email-id' } : { message: 'refused' }), {
    status, headers: { 'content-type': 'application/json' },
  });
}));

describe('sending a link by email through Resend', () => {
  it('sends the request in the shape of Resend\'s API', async () => {
    stubFetch();
    const id = await sendMail(MAIL, { to: 'plimby@example.test', subject: 'A subject', text: 'A text.' });
    expect(id).toBe('made-up-email-id');
    expect(calls).toHaveLength(1);
    const { url, init } = calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(url).toBe(RESEND_URL);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ Authorization: 'Bearer not-a-real-key', 'Content-Type': 'application/json' });
    expect(JSON.parse(init.body)).toEqual({
      from: 'Ledger <ledger@example.test>', to: ['plimby@example.test'], subject: 'A subject', text: 'A text.',
    });
  });

  it('a sign-up sends the sign-in link by email, and nothing is printed', async () => {
    stubFetch();
    const b = browser({ ...env, ...MAIL });
    const res = await b.post('/sign-up', { first_name: 'Plimby', last_name: 'Ploffington', email: 'plimby@example.test' });
    expect(res.status).toBe(303);
    const body = JSON.parse(calls[0].init.body);
    expect(body.subject).toBe(t('sign_in_email_subject'));
    const link = body.text.match(/http:\/\/localhost:8787\/sign-in\/link\?token=\S+/)[0];
    expect(body.text).toContain(t('sign_in_email_limit', { minutes: SIGN_IN_MINUTES }));
    expect(log.lines()).toHaveLength(0);
    // And the link works.
    expect((await b.post('/sign-in/link', { token: tokenOf(link) })).status).toBe(303);
  });

  it('without the key or the from-address, the page says email is not set up and nothing is made', async () => {
    stubFetch();
    const res = await browser(env).post('/sign-up', { first_name: 'Plimby', last_name: 'Ploffington', email: 'plimby@example.test' });
    expect(res.status).toBe(503);
    expect(await res.text()).toContain(escapeHtml(t('mail_not_set_up')));
    expect(calls).toHaveLength(0);
    expect(await db.prepare('SELECT * FROM person').first()).toBeNull();
    expect(await db.prepare('SELECT * FROM sign_in_token').first()).toBeNull();
  });

  it('when Resend refuses, the page says the email could not be sent', async () => {
    stubFetch(422);
    const res = await browser({ ...env, ...MAIL }).post('/sign-up', { first_name: 'Plimby', last_name: 'Ploffington', email: 'plimby@example.test' });
    expect(res.status).toBe(503);
    expect(await res.text()).toContain(escapeHtml(t('mail_failed')));
  });
});
