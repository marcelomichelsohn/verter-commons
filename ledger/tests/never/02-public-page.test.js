import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { seedAgreement, insert } from '../helpers/fixtures.js';
import { assertPublicSafe } from '../../src/guards/public-page.js';
import { totals } from '../../src/money/totals.js';

describe('must-never 2: the homepage shows only first names, connections and totals', () => {
  let db, dispose, payload;
  beforeAll(async () => {
    ({ db, dispose } = await freshDb());
    const one = await seedAgreement(db);
    const two = await seedAgreement(db, { provider: { first_name: 'Zibbet', last_name: 'Fennimore' }, client: { first_name: 'Orla', last_name: 'Wexcombe' } });
    const entry = (a, kind, amount) => insert(db, 'entry', { agreement_id: a.agreementId, kind, amount, on_date: '2026-11-20', entered_by: a.providerId });
    await entry(one, 'money installment', 56000);
    await entry(two, 'money installment', 61300);
    await entry(one, 'revenue-share payment', 12000);
    await entry(two, 'revenue-share payment', 8750);

    const { results: agreements } = await db.prepare(
      'SELECT a.id, a.provider_id, a.client_id, a.signed_on, v.goods_unit_price FROM agreement a JOIN agreement_version v ON v.agreement_id = a.id',
    ).all();
    const { results: entries } = await db.prepare('SELECT * FROM entry').all();
    const { results: names } = await db.prepare('SELECT first_name FROM person').all();
    payload = {
      totals: totals({ agreements, entries, sales: [], now: new Date('2026-11-25T12:00:00Z') }),
      people: names.map((n) => n.first_name),
    };
  });
  afterAll(() => dispose());

  it('a payload of totals and first names passes', async () => {
    await assertPublicSafe(payload, db);
  });

  it('a total fed by one agreement is still a total', async () => {
    await assertPublicSafe({ totals: { revenueShare: 12000 }, people: payload.people }, db);
  });

  it('the same amount shown outside the totals is refused', async () => {
    await expect(assertPublicSafe({ totals: payload.totals, people: payload.people, lastPayment: 12000 }, db))
      .rejects.toThrow(/single agreement/);
  });
});
