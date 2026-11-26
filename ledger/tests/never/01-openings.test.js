import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { seedAgreement, admin, person } from '../helpers/fixtures.js';
import { openAgreement, listAllOpenings, assertReadLeavesOpening } from '../../src/guards/openings.js';

describe('must-never 1: an agreement is opened by an outsider only with an opening recorded', () => {
  let db, dispose, a, adminId;
  beforeAll(async () => {
    ({ db, dispose } = await freshDb());
    a = await seedAgreement(db);
    adminId = await admin(db);
  });
  afterAll(() => dispose());

  it('the admin opening an agreement leaves an opening row', async () => {
    await assertReadLeavesOpening(db, { personId: adminId, agreementId: a.agreementId, whoKind: 'admin' }, openAgreement);
  });

  it('the opening records who opened it and when, and the admin can list it', async () => {
    const list = await listAllOpenings(db, { personId: adminId });
    expect(list.length).toBeGreaterThan(0);
    expect(list[0]).toMatchObject({ agreement_id: a.agreementId, who_kind: 'admin', who_first_name: 'Teglin' });
    expect(list[0].opened_at).toBeTruthy();
  });

  it('the two people read their own agreement without an opening', async () => {
    const count = async () => (await db.prepare('SELECT COUNT(*) AS n FROM opening').first()).n;
    const before = await count();
    const details = await openAgreement(db, { personId: a.providerId, agreementId: a.agreementId });
    expect(details.version.version).toBe(1);
    expect(await count()).toBe(before);
  });

  it('someone else can not open it, nor list the openings', async () => {
    const outsider = await person(db, { first_name: 'Marnox', is_market: 1 });
    await expect(openAgreement(db, { personId: outsider, agreementId: a.agreementId, whoKind: 'admin' })).rejects.toThrow(/GuardError|admin/);
    await expect(openAgreement(db, { personId: outsider, agreementId: a.agreementId })).rejects.toThrow();
    await expect(listAllOpenings(db, { personId: outsider })).rejects.toThrow();
    await expect(listAllOpenings(db, { personId: a.clientId })).rejects.toThrow();
  });

  it('an opening can not be changed or deleted', async () => {
    await expect(db.prepare('DELETE FROM opening').run()).rejects.toThrow(/append-only/);
    await expect(db.prepare("UPDATE opening SET who_kind = 'admin'").run()).rejects.toThrow(/append-only/);
  });
});
