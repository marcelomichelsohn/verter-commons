import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { seedAgreement } from '../helpers/fixtures.js';
import { assertLookInsideAllowed } from '../../src/guards/look-inside.js';

describe('wrong case, look inside', () => {
  let db, dispose, real;
  beforeAll(async () => {
    ({ db, dispose } = await freshDb());
    real = await seedAgreement(db, { madeUp: false });
  });
  afterAll(() => dispose());

  it('a look-inside on an agreement between real people', async () => {
    await expect(assertLookInsideAllowed(db, real.agreementId)).resolves.toBeUndefined();
  });
});
