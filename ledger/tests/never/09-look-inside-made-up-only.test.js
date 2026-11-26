import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { seedAgreement } from '../helpers/fixtures.js';
import { assertLookInsideAllowed } from '../../src/guards/look-inside.js';
import { openAgreement } from '../../src/guards/openings.js';

describe('look inside: only an agreement between two made-up people', () => {
  let db, dispose, madeUp, half;
  beforeAll(async () => {
    ({ db, dispose } = await freshDb());
    madeUp = await seedAgreement(db, { madeUp: true });
    half = await seedAgreement(db, { madeUp: true, client: { made_up: 0, first_name: 'Orla' } });
  });
  afterAll(() => dispose());

  it('a made-up agreement can be looked inside', async () => {
    await assertLookInsideAllowed(db, madeUp.agreementId);
  });

  it('one real person is enough to refuse it, before anything is read', async () => {
    await expect(openAgreement(db, { agreementId: half.agreementId, whoKind: 'look-inside visitor' })).rejects.toThrow(/made-up/);
    const { n } = await db.prepare('SELECT COUNT(*) AS n FROM opening WHERE agreement_id = ?').bind(half.agreementId).first();
    expect(n).toBe(0);
  });
});
