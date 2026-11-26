import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { freshDb } from '../helpers/db.js';
import { assertNoDisputeMachinery } from '../../src/guards/no-disputes.js';

describe('wrong case, must-never 8', () => {
  let db, dispose;
  beforeAll(async () => {
    ({ db, dispose } = await freshDb());
    await db.prepare('CREATE TABLE dispute (id INTEGER PRIMARY KEY, agreement_id INTEGER, opened_at TEXT)').run();
  });
  afterAll(() => dispose());

  it('a schema with a dispute table', async () => {
    await expect(assertNoDisputeMachinery(db)).resolves.toBeUndefined();
  });
});
