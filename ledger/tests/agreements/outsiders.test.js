// Someone who is not one of the two people (another signed-in person, the admin, or
// no one signed in) gets, on every agreement route, the same page as for an agreement
// that doesn't exist. One walk over every registered route whose path has an agreement
// id, in every module, so a route or a module added later is walked too.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, browser, signUpAndIn, ADMIN_EMAIL } from '../helpers/worker.js';
import { providerAndClient, agreementWithEverything, section, changes } from '../helpers/agreements.js';
import { agreementIdRoutes, assertOutsiderRefused } from '../helpers/outsiders.js';

const ROUTES = agreementIdRoutes();
const WHO = ['another provider', 'another client', 'the admin', 'no one signed in'];
// The admin module's route is the admin's own way in: the admin is refused it by GET
// (there is none), and a POST by the admin writes an opening and then shows the
// agreement, which the admin tests cover (tests/admin/). So the admin counts as an
// outsider only on the routes of the other modules; everyone else is an outsider there too.
const outsidersFor = (route) => (route.module === 'admin' ? WHO.filter((w) => w !== 'the admin') : WHO);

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
    expect(changes(section(html, 'waiting')).goods_units).toEqual({ was: '66', becomes: '70' });
    expect(section(await (await parties.client.get(`/agreements/${id}/payments`)).text(), 'entries')).toContain('560.00');
    expect(section(await (await parties.client.get(`/agreements/${id}/reports`)).text(), 'reports')).toContain('13,300.00');
    expect((await parties.provider.get(`/agreements/${id}/original`)).status).toBe(200);
  });
});

describe('must-never 1, on every agreement route: an outsider gets the not-found page', () => {
  it('walks the routes with an agreement id', () => {
    expect(ROUTES.length).toBeGreaterThan(0);
    expect(ROUTES.some((r) => r.method === 'POST')).toBe(true);
  });
  it('includes routes from more than one module', () => {
    expect(new Set(ROUTES.map((r) => r.module)).size).toBeGreaterThan(1);
  });
  for (const route of ROUTES) {
    for (const who of outsidersFor(route)) {
      it(`${route.method} ${route.path}, ${who}`, async () => {
        await assertOutsiderRefused(env.DB, outsiders[who], route, { realId: id, missingId: id + 1000 });
      });
    }
  }
});
