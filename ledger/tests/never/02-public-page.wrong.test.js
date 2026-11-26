import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { seedAgreement } from '../helpers/fixtures.js';
import { assertPublicSafe } from '../../src/guards/public-page.js';

describe('wrong case, must-never 2', () => {
  let db, dispose;
  beforeAll(async () => {
    ({ db, dispose } = await freshDb());
    await seedAgreement(db);
  });
  afterAll(() => dispose());

  it('a homepage payload with a last name', async () => {
    const payload = { people: ['Plimby Ploffington', 'Vostra'], totals: { connections: 1 } };
    await expect(assertPublicSafe(payload, db)).resolves.toBeUndefined();
  });
});
