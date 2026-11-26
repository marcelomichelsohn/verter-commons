// Walks every registered route as a signed-in person who has not accepted the terms, and
// as one who accepted an older version of them. A route added later is walked too, with
// no change here: if it answers anything but a redirect to /terms, this fails.
import { describe, it, beforeAll, afterAll } from 'vitest';
import { ROUTES } from '../../src/routes/index.js';
import { isOpenBeforeTerms } from '../../src/guards/index.js';
import { setup, browser, sessionFor, assertSentToTerms } from '../helpers/worker.js';
import { person } from '../helpers/fixtures.js';

// '/agreements/:id' -> '/agreements/1'
const samplePath = (path) => path.replace(/:[a-z_]+/gi, '1');

const WHO = {
  'has not accepted the terms': { terms_accepted_at: null, terms_version: null },
  'accepted an older version of the terms': { terms_accepted_at: '2026-11-21T09:00:00Z', terms_version: '0123456789abcdef' },
};

let db, env, dispose;
const browsers = {};
beforeAll(async () => {
  ({ db, env, dispose } = await setup());
  let n = 0;
  for (const [who, terms] of Object.entries(WHO)) {
    n += 1;
    const id = await person(db, { first_name: 'Vostra', email: `vostra${n}@example.test`, is_provider: 1, ...terms });
    browsers[who] = browser(env);
    browsers[who].cookie = await sessionFor(db, id);
  }
});
afterAll(() => dispose());

describe('must-never 7, on every page: no route lets a person in before the current terms', () => {
  const walked = ROUTES.filter((r) => !isOpenBeforeTerms(r.path));
  it('walks at least the routes that need someone signed in', () => {
    if (!walked.some((r) => r.signedIn)) throw new Error('no signed-in route was walked');
  });
  for (const who of Object.keys(WHO)) {
    for (const r of walked) {
      it(`${r.method} ${r.path}, a person who ${who}`, async () => {
        const path = samplePath(r.path);
        const b = browsers[who];
        const res = r.method === 'POST' ? await b.post(path, {}) : await b.get(path);
        assertSentToTerms(res, `${r.method} ${r.path}`);
      });
    }
  }
});
