// The second rule of style/CONTEXT.md (27/11): a button that can't be undone never sits
// next to a link in a list; it lives on the thing's own page.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog } from '../helpers/worker.js';
import { providerAndClient, agreementInForce, section } from '../helpers/agreements.js';
import { today } from '../../src/pages/format.js';

let env, dispose, log, p, id, entryId, listingId;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  p = await providerAndClient(env, log);
  id = await agreementInForce(p, { goods_units: '12' });
  await p.client.post(`/agreements/${id}/payments`, { kind: 'money installment', amount: '560.00', on_date: today(env) });
  entryId = (await env.DB.prepare('SELECT id FROM entry ORDER BY id DESC').first()).id;
  await p.provider.post(`/agreements/${id}/listings`, { description: 'A jar of moonberry jam', price: '40.00', units: '3' });
  listingId = (await env.DB.prepare('SELECT id FROM listing ORDER BY id DESC').first()).id;
});
afterAll(async () => { log.stop(); await dispose(); });

describe('a button that can\'t be undone lives on the thing\'s own page', () => {
  it('removing a payment line: not in the list, only with that line\'s correction', async () => {
    const list = await (await p.client.get(`/agreements/${id}/payments`)).text();
    expect(section(list, 'entries')).toContain(`payments?correct=${entryId}#correct`);
    expect(list).not.toContain(`/payments/${entryId}/remove"`);
    const correcting = await (await p.client.get(`/agreements/${id}/payments?correct=${entryId}`)).text();
    expect(section(correcting, 'correct')).toContain(`action="/agreements/${id}/payments/${entryId}/remove"`);
  });

  it('asking the client for a picture: not in the list of listings, only on the listing\'s own page', async () => {
    const list = await (await p.provider.get(`/agreements/${id}/listings`)).text();
    expect(list).not.toContain(`/listings/${listingId}/ask"`);
    const own = await (await p.provider.get(`/listings/${listingId}/edit`)).text();
    expect(section(own, 'ask')).toContain(`action="/listings/${listingId}/ask"`);
  });
});
