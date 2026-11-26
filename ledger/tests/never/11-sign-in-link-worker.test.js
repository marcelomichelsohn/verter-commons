// The print switch through the Worker's own fetch: on a host that is not this machine,
// asking for a sign-in link prints nothing and leaves no link that works, whatever page
// answers. The guard-level case (11-sign-in-link) and its .wrong case cover the guard.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setup, browser, captureLog } from '../helpers/worker.js';
import { person } from '../helpers/fixtures.js';
import { PRINT_FLAG } from '../../src/guards/sign-in-link.js';

const EMAIL = 'plimby@example.test';
const DEPLOYED = 'https://ledger.example.test';

let db, env, dispose, log, errors;
beforeEach(async () => {
  ({ db, env, dispose } = await setup({ [PRINT_FLAG]: '1' }));
  log = captureLog();
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(async () => { log.stop(); errors.mockRestore(); await dispose(); });

const tokens = async () => (await db.prepare('SELECT COUNT(*) AS n FROM sign_in_token').first()).n;

describe('sign-in link: the print switch on a deployed host, through the Worker', () => {
  it('asking for a link prints nothing and makes no link', async () => {
    await person(db, { first_name: 'Plimby', email: EMAIL, is_provider: 1 });
    const b = browser(env, { origin: DEPLOYED });
    await b.post('/sign-in', { email: EMAIL });
    await b.post('/sign-up', { first_name: 'Vostra', last_name: 'Grumblewick', email: 'vostra@example.test' });
    expect(log.lines()).toEqual([]);
    // What the error log gets says neither who asked nor any link.
    for (const call of errors.mock.calls) {
      const line = call.join(' ');
      expect(line).not.toContain(EMAIL);
      expect(line).not.toContain('token=');
    }
    expect(await tokens()).toBe(0);
  });

  it('the same request on localhost prints the link, so the case above is not empty', async () => {
    await person(db, { first_name: 'Plimby', email: EMAIL, is_provider: 1 });
    await browser(env).post('/sign-in', { email: EMAIL });
    expect(log.linkFor(EMAIL)).toMatch(/token=/);
    expect(await tokens()).toBe(1);
  });
});
