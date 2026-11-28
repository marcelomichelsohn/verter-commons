// The look-inside view (D12): only agreements between two made-up people, read only, and
// every visit through the page writes an opening first.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, browser } from '../helpers/worker.js';
import { seedAgreement } from '../helpers/fixtures.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';

const t = words('look-inside');
const openings = async (db, id) => (await db.prepare(
  "SELECT COUNT(*) AS n FROM opening WHERE agreement_id = ? AND who_kind = 'look-inside visitor'",
).bind(id).first()).n;

describe('look inside as a made-up person', () => {
  let env, dispose, made, real, b;
  beforeAll(async () => {
    ({ env, dispose } = await setup());
    made = await seedAgreement(env.DB, { madeUp: true });
    real = await seedAgreement(env.DB, { madeUp: false, provider: { first_name: 'Quillo' }, client: { first_name: 'Ressa' } });
    b = browser(env);
  });
  afterAll(() => dispose());

  it('lists the made-up agreement and not the one with real people', async () => {
    const html = await (await b.get('/look-inside')).text();
    expect(html).toContain(`action="/look-inside/${made.agreementId}"`);
    expect(html).not.toContain(`action="/look-inside/${real.agreementId}"`);
    expect(html).not.toContain('Quillo');
  });

  it('opens a made-up agreement read only, and writes an opening each time', async () => {
    const res = await b.post(`/look-inside/${made.agreementId}`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(escapeHtml(t('opened_title')));
    expect(html).not.toContain(`/agreements/${made.agreementId}/sign"`);
    expect(html).not.toContain(`/agreements/${made.agreementId}/change"`);
    expect(await openings(env.DB, made.agreementId)).toBe(1);
    await b.post(`/look-inside/${made.agreementId}`);
    expect(await openings(env.DB, made.agreementId)).toBe(2);
  });

  it('refuses an agreement with a real person in it with the not-found page, and writes nothing', async () => {
    const res = await b.post(`/look-inside/${real.agreementId}`);
    expect(res.status).toBe(404);
    expect(await openings(env.DB, real.agreementId)).toBe(0);
  });

  it('has no way to open one by a plain link', async () => {
    expect((await b.get(`/look-inside/${made.agreementId}`)).status).toBe(404);
  });
});
