// Wrong case for the terms walk: a page that answers without going through
// requireTerms (here, a handler standing in for a route mounted around the router)
// must be caught by the same check the walk runs on every route.
import { describe, it, expect } from 'vitest';
import { assertSentToTerms } from '../helpers/worker.js';

describe('wrong case, must-never 7 at the page level', () => {
  it('a route that skips requireTerms and shows its page', async () => {
    const skipsTerms = async () => new Response('<p>your agreements</p>', { status: 200 });
    const res = await skipsTerms(new Request('http://localhost:8787/agreements'));
    expect(() => assertSentToTerms(res, 'GET /agreements')).not.toThrow();
  });
});
