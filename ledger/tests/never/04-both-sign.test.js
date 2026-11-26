import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { seedAgreement, amend, VERSION_ONE, person, insert } from '../helpers/fixtures.js';
import { versionInForce, assertBothSigned } from '../../src/guards/both-sign.js';

describe('must-never 4: no change without both signatures, and every version shows what changed', () => {
  let db, dispose, a, v2, v3;
  beforeAll(async () => {
    ({ db, dispose } = await freshDb());
    a = await seedAgreement(db);
    v2 = await amend(db, {
      agreementId: a.agreementId, version: 2, writtenBy: a.providerId, previous: VERSION_ONE,
      changes: { share_percent: 25 }, signers: [a.providerId, a.clientId],
    });
    v3 = await amend(db, {
      agreementId: a.agreementId, version: 3, writtenBy: a.providerId, previous: v2.row,
      changes: { goods_units: 71 }, signers: [a.providerId],
    });
  });
  afterAll(() => dispose());

  it('versions signed by both pass, and the latest of them is in force', async () => {
    await assertBothSigned(db, a.v1);
    await assertBothSigned(db, v2.id);
    const inForce = await versionInForce(db, a.agreementId);
    expect(inForce.version).toBe(2);
    expect(JSON.parse(inForce.diff)).toEqual({ share_percent: { from: 20, to: 25 } });
  });

  it('a version with one signature is not in force', async () => {
    await expect(assertBothSigned(db, v3.id)).rejects.toThrow(/both signatures/);
  });

  it('a signature from outside the agreement is refused', async () => {
    const outsider = await person(db, { first_name: 'Marnox' });
    await insert(db, 'signature', { version_id: v3.id, person_id: outsider });
    await expect(assertBothSigned(db, v3.id)).rejects.toThrow(/outside the agreement/);
  });

  it('a new version whose diff is empty or wrong is refused', async () => {
    const b = await seedAgreement(db);
    const same = await insert(db, 'agreement_version', {
      agreement_id: b.agreementId, version: 2, written_by: b.providerId, diff: '{}', ...VERSION_ONE,
    });
    for (const p of [b.providerId, b.clientId]) await insert(db, 'signature', { version_id: same, person_id: p });
    await expect(assertBothSigned(db, same)).rejects.toThrow(/change something/);

    const lying = await insert(db, 'agreement_version', {
      agreement_id: b.agreementId, version: 3, written_by: b.providerId, diff: '{"price":{"from":1,"to":2}}',
      ...VERSION_ONE, share_percent: 30,
    });
    for (const p of [b.providerId, b.clientId]) await insert(db, 'signature', { version_id: lying, person_id: p });
    await expect(assertBothSigned(db, lying)).rejects.toThrow(/does not match/);
  });

  it('the database refuses a later version with no diff at all', async () => {
    await expect(insert(db, 'agreement_version', {
      agreement_id: a.agreementId, version: 9, written_by: a.providerId, ...VERSION_ONE,
    })).rejects.toThrow(/CHECK/);
  });
});
