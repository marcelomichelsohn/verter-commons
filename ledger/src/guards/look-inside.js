// The read-only "look inside as a made-up person" view: only for an agreement whose
// two people are both made up. Every visit goes through openAgreement, which writes
// an opening first.
import { GuardError } from './guard-error.js';

const RULE = 'look-inside';

export async function assertLookInsideAllowed(db, agreementId) {
  const row = await db.prepare(
    `SELECT p.made_up AS provider_made_up, c.made_up AS client_made_up
       FROM agreement a
       JOIN person p ON p.id = a.provider_id
       JOIN person c ON c.id = a.client_id
      WHERE a.id = ?`,
  ).bind(agreementId).first();
  if (!row) throw new GuardError(RULE, 'no such agreement');
  if (row.provider_made_up !== 1 || row.client_made_up !== 1) {
    throw new GuardError(RULE, 'only an agreement between two made-up people can be looked inside');
  }
}
