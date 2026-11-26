import { describe, it, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { assertNoDisputeMachinery } from '../../src/guards/no-disputes.js';

describe('must-never 8: the system never steps into a dispute', () => {
  let db, dispose;
  beforeAll(async () => ({ db, dispose } = await freshDb()));
  afterAll(() => dispose());

  it('the schema has no table or column for disputes, rulings or scores', async () => {
    await assertNoDisputeMachinery(db);
  });
});
