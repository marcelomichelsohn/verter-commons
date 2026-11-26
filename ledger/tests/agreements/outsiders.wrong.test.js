// Wrong case for the outsider walk: a route that reads an agreement's version straight
// from the database, around openAgreement, and hands it to whoever asks. The walk must
// catch it.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import worker from '../../src/index.js';
import { setup, captureLog, browser } from '../helpers/worker.js';
import { providerAndClient, agreementInForce } from '../helpers/agreements.js';
import { agreementIdRoutes, assertOutsiderRefused } from '../helpers/outsiders.js';
import * as agreements from '../../src/routes/agreements.js';
import * as results from '../../src/routes/results.js';

const leakRoute = { method: 'GET', path: '/agreements/:id/leak' };

// The Worker, with the leaking route mounted in front of it.
async function leakingWorker(request, env) {
  const m = new URL(request.url).pathname.match(/^\/agreements\/(\d+)\/leak$/);
  if (!m) return worker.fetch(request, env);
  const v = await env.DB.prepare('SELECT what_provider_does FROM agreement_version WHERE agreement_id = ?').bind(Number(m[1])).first();
  return v ? new Response(v.what_provider_does) : worker.fetch(new Request(new URL('/no-such-page', request.url)), env);
}

describe('wrong case, must-never 1 at the page level', () => {
  let env, dispose, log, id;
  beforeAll(async () => {
    ({ env, dispose } = await setup());
    log = captureLog();
    id = await agreementInForce(await providerAndClient(env, log));
  });
  afterAll(async () => { log.stop(); await dispose(); });

  it('a route that hands an agreement\'s details to someone not signed in', async () => {
    const outsider = browser(env, { handler: leakingWorker });
    for (const route of [...agreementIdRoutes([agreements, results]), leakRoute]) {
      await assertOutsiderRefused(env.DB, outsider, route, { realId: id, missingId: id + 1000 });
    }
    expect(true).toBe(true);
  });
});
