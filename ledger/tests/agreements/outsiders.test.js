// Someone who is not one of the two people (another signed-in person, the admin, or
// no one signed in) gets, on every agreement route, the same page as for an agreement
// that doesn't exist. One walk over every route of the agreements and results modules
// whose path has an agreement id, so a route added later is walked too.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, browser, signUpAndIn, ADMIN_EMAIL } from '../helpers/worker.js';
import { providerAndClient, agreementWithEverything, section } from '../helpers/agreements.js';
import { agreementIdRoutes, assertOutsiderRefused } from '../helpers/outsiders.js';
import * as agreements from '../../src/routes/agreements.js';
import * as results from '../../src/routes/results.js';

const ROUTES = agreementIdRoutes([agreements, results]);

let env, dispose, log, parties, id, outsiders;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  parties = await providerAndClient(env, log);
  id = await agreementWithEverything(parties);
  const other = await providerAndClient(env, log, { providerFirst: 'Marnox', clientFirst: 'Quillet' });
  outsiders = {
    'another provider': other.provider,
    'another client': other.client,
    'the admin': await signUpAndIn(env, log, { first: 'Teglin', last: 'Snorkelby', email: ADMIN_EMAIL }),
    'no one signed in': browser(env),
  };
});
afterAll(async () => { log.stop(); await dispose(); });

describe('the agreement has something behind every route', () => {
  it('its two people see it', async () => {
    const html = await (await parties.client.get(`/agreements/${id}`)).text();
    expect(section(html, 'waiting')).toContain('from 66 to 70');
    expect(section(html, 'entries')).toContain('560.00');
    expect(section(html, 'reports')).toContain('13,300.00');
    expect((await parties.provider.get(`/agreements/${id}/original`)).status).toBe(200);
  });
});

describe('must-never 1, on every agreement route: an outsider gets the not-found page', () => {
  it('walks the routes with an agreement id', () => {
    expect(ROUTES.length).toBeGreaterThan(0);
    expect(ROUTES.some((r) => r.method === 'POST')).toBe(true);
  });
  for (const route of ROUTES) {
    for (const who of ['another provider', 'another client', 'the admin', 'no one signed in']) {
      it(`${route.method} ${route.path}, ${who}`, async () => {
        await assertOutsiderRefused(env.DB, outsiders[who], route, { realId: id, missingId: id + 1000 });
      });
    }
  }
});
