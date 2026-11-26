import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { seedAgreement, admin } from '../helpers/fixtures.js';
import { assertReadLeavesOpening } from '../../src/guards/openings.js';

// A read path that hands the admin an agreement's terms without writing an opening.
const brokenReadPath = (db, { agreementId }) =>
  db.prepare('SELECT * FROM agreement_version WHERE agreement_id = ?').bind(agreementId).first();

describe('wrong case, must-never 1', () => {
  let db, dispose, a, adminId;
  beforeAll(async () => {
    ({ db, dispose } = await freshDb());
    a = await seedAgreement(db);
    adminId = await admin(db);
  });
  afterAll(() => dispose());

  it('a read path that skips the opening', async () => {
    await expect(
      assertReadLeavesOpening(db, { personId: adminId, agreementId: a.agreementId, whoKind: 'admin' }, brokenReadPath),
    ).resolves.toBeUndefined();
  });
});
