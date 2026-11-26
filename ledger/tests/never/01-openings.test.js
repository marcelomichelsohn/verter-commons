import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { seedAgreement, admin, person } from '../helpers/fixtures.js';
import { openAgreement, listOpenings, assertReadLeavesOpening } from '../../src/guards/openings.js';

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

  it('the two people see who opened it and when', async () => {
    const list = await listOpenings(db, { personId: a.clientId, agreementId: a.agreementId });
    expect(list.length).toBeGreaterThan(0);
    expect(list[0]).toMatchObject({ who_kind: 'admin', who_first_name: 'Teglin' });
    expect(list[0].opened_at).toBeTruthy();
  });

  it('the two people read their own agreement without an opening', async () => {
    const before = (await listOpenings(db, { personId: a.providerId, agreementId: a.agreementId })).length;
    const details = await openAgreement(db, { personId: a.providerId, agreementId: a.agreementId });
    expect(details.version.version).toBe(1);
    expect((await listOpenings(db, { personId: a.providerId, agreementId: a.agreementId })).length).toBe(before);
  });

  it('someone else can not open it, nor list its openings', async () => {
    const outsider = await person(db, { first_name: 'Marnox', is_market: 1 });
    await expect(openAgreement(db, { personId: outsider, agreementId: a.agreementId, whoKind: 'admin' })).rejects.toThrow(/GuardError|admin/);
    await expect(openAgreement(db, { personId: outsider, agreementId: a.agreementId })).rejects.toThrow();
    await expect(listOpenings(db, { personId: outsider, agreementId: a.agreementId })).rejects.toThrow();
  });

  it('an opening can not be changed or deleted', async () => {
    await expect(db.prepare('DELETE FROM opening').run()).rejects.toThrow(/append-only/);
    await expect(db.prepare("UPDATE opening SET who_kind = 'admin'").run()).rejects.toThrow(/append-only/);
  });
});
