import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { seedAgreement } from '../helpers/fixtures.js';
import { assertReadLeavesOpening } from '../../src/guards/openings.js';
import { assertLookInsideAllowed } from '../../src/guards/look-inside.js';

// A look-inside view that checks the agreement is made up but forgets the opening.
async function brokenLookInside(db, { agreementId }) {
  await assertLookInsideAllowed(db, agreementId);
  return db.prepare('SELECT * FROM agreement_version WHERE agreement_id = ?').bind(agreementId).first();
}

describe('wrong case, look inside writes an opening', () => {
  let db, dispose, a;
  beforeAll(async () => {
    ({ db, dispose } = await freshDb());
    a = await seedAgreement(db, { madeUp: true });
  });
  afterAll(() => dispose());

  it('a look-inside visit that writes no opening', async () => {
    await expect(
      assertReadLeavesOpening(db, { agreementId: a.agreementId, whoKind: 'look-inside visitor' }, brokenLookInside),
    ).resolves.toBeUndefined();
  });
});
