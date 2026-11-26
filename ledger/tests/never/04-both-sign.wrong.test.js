import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { seedAgreement, amend, VERSION_ONE } from '../helpers/fixtures.js';
import { assertBothSigned } from '../../src/guards/both-sign.js';

describe('wrong case, must-never 4', () => {
  let db, dispose, v2;
  beforeAll(async () => {
    ({ db, dispose } = await freshDb());
    const a = await seedAgreement(db);
    v2 = await amend(db, {
      agreementId: a.agreementId, version: 2, writtenBy: a.providerId, previous: VERSION_ONE,
      changes: { baseline: 1210000 }, signers: [a.providerId],
    });
  });
  afterAll(() => dispose());

  it('a version with one signature', async () => {
    await expect(assertBothSigned(db, v2.id)).resolves.toBeUndefined();
  });
});
