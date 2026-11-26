import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { seedAgreement } from '../helpers/fixtures.js';
import { openAgreement, listOpenings, assertReadLeavesOpening } from '../../src/guards/openings.js';

describe('look inside: every visit writes an opening', () => {
  let db, dispose, a;
  beforeAll(async () => {
    ({ db, dispose } = await freshDb());
    a = await seedAgreement(db, { madeUp: true });
  });
  afterAll(() => dispose());

  it('a visitor looking inside leaves an opening each time', async () => {
    const visitor = { agreementId: a.agreementId, whoKind: 'look-inside visitor' };
    await assertReadLeavesOpening(db, visitor, openAgreement);
    await assertReadLeavesOpening(db, visitor, openAgreement);
    const list = await listOpenings(db, { personId: a.providerId, agreementId: a.agreementId });
    expect(list.filter((o) => o.who_kind === 'look-inside visitor')).toHaveLength(2);
  });

  it('even one of the two people looking inside through the view leaves an opening', async () => {
    await assertReadLeavesOpening(db, { personId: a.clientId, agreementId: a.agreementId, whoKind: 'look-inside visitor' }, openAgreement);
  });
});
