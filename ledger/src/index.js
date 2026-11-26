// The Worker. The pages come next; for now it refuses live keys, proves the commons
// files parse, and answers a plain placeholder.
import { assertTestMode } from './guards/test-mode.js';
import { fields, rules, neverHappens, defaults } from './commons.js';

export default {
  async fetch(request, env) {
    assertTestMode(env);
    fields(); defaults(); rules(); neverHappens();
    return new Response('not built yet\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  },
};
