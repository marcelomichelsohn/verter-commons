// Walks every registered route as a signed-in person who has not accepted the terms.
// A route added later is walked too, with no change here: if it answers anything but
// a redirect to /terms, this fails.
import { describe, it, beforeAll, afterAll } from 'vitest';
import { ROUTES } from '../../src/routes/index.js';
import { isOpenBeforeTerms } from '../../src/guards/index.js';
import { setup, browser, sessionFor, assertSentToTerms } from '../helpers/worker.js';
import { person } from '../helpers/fixtures.js';

// '/agreements/:id' -> '/agreements/1'
const samplePath = (path) => path.replace(/:[a-z_]+/gi, '1');

let db, env, dispose, b;
beforeAll(async () => {
  ({ db, env, dispose } = await setup());
  const id = await person(db, { first_name: 'Vostra', email: 'vostra@example.test', is_provider: 1, terms_accepted_at: null });
  b = browser(env);
  b.cookie = await sessionFor(db, id);
});
afterAll(() => dispose());

describe('must-never 7, on every page: no route lets a person in before the terms', () => {
  const walked = ROUTES.filter((r) => !isOpenBeforeTerms(r.path));
  it('walks at least the routes that need someone signed in', () => {
    if (!walked.some((r) => r.signedIn)) throw new Error('no signed-in route was walked');
  });
  for (const r of walked) {
    it(`${r.method} ${r.path}`, async () => {
      const path = samplePath(r.path);
      const res = r.method === 'POST' ? await b.post(path, {}) : await b.get(path);
      assertSentToTerms(res, `${r.method} ${r.path}`);
    });
  }
});
