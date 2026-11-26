// Must-never 1: no one other than the two people in an agreement can open it through
// the system without both of them seeing who did and when.
import { GuardError } from './guard-error.js';
import { versionInForce } from './both-sign.js';
import { assertLookInsideAllowed } from './look-inside.js';

const RULE = 'must-never 1';
export const WHO_KINDS = new Set(['admin', 'look-inside visitor']);

async function agreementRow(db, agreementId) {
  const a = await db.prepare('SELECT * FROM agreement WHERE id = ?').bind(agreementId).first();
  if (!a) throw new GuardError(RULE, 'no such agreement');
  return a;
}

const isParty = (a, personId) => personId != null && (a.provider_id === personId || a.client_id === personId);

// The only way to read an agreement's details. A non-party gets them only after the
// opening row is written; if the write fails, nothing is returned.
//   personId  the reader (null for a visitor who is not signed in)
//   whoKind   'admin' or 'look-inside visitor' when the reader is not one of the two
// Returns { agreement, version }, plus openingId when an opening was written.
export async function openAgreement(db, { personId = null, agreementId, whoKind = null }) {
  const agreement = await agreementRow(db, agreementId);
  if (whoKind !== 'look-inside visitor' && isParty(agreement, personId)) {
    return { agreement, version: await versionInForce(db, agreementId) };
  }
  if (!WHO_KINDS.has(whoKind)) throw new GuardError(RULE, 'only the two people, the admin or a look-inside visitor can open an agreement');
  if (whoKind === 'admin') {
    const p = personId == null ? null
      : await db.prepare('SELECT is_admin FROM person WHERE id = ?').bind(personId).first();
    if (!p || p.is_admin !== 1) throw new GuardError(RULE, 'only the admin can open an agreement they are not part of');
  } else {
    await assertLookInsideAllowed(db, agreementId);
  }
  const res = await db.prepare('INSERT INTO opening (agreement_id, who_id, who_kind) VALUES (?, ?, ?)')
    .bind(agreementId, personId, whoKind).run();
  if (!res.success || res.meta?.changes !== 1) throw new GuardError(RULE, 'the opening was not recorded');
  return { agreement, version: await versionInForce(db, agreementId), openingId: res.meta.last_row_id };
}

// The two people see every opening of their agreement.
export async function listOpenings(db, { personId, agreementId }) {
  const agreement = await agreementRow(db, agreementId);
  if (!isParty(agreement, personId)) throw new GuardError(RULE, 'only the two people list the openings of their agreement');
  const { results } = await db.prepare(
    `SELECT o.who_kind, o.opened_at, p.first_name AS who_first_name, p.made_up AS who_made_up
       FROM opening o LEFT JOIN person p ON p.id = o.who_id
      WHERE o.agreement_id = ? ORDER BY o.opened_at, o.id`,
  ).bind(agreementId).all();
  return results;
}

const countOpenings = async (db, agreementId, personId, whoKind) => (await db.prepare(
  'SELECT COUNT(*) AS n FROM opening WHERE agreement_id = ? AND who_id IS ? AND who_kind = ?',
).bind(agreementId, personId, whoKind).first()).n;

// The check: runs a read path for a reader and throws if the reader is not one of the
// two people, got details back, and no new opening row by them exists.
//   readPath(db, { personId, agreementId, whoKind }) -> details or null
export async function assertReadLeavesOpening(db, reader, readPath) {
  const { personId = null, agreementId, whoKind = null } = reader;
  const agreement = await agreementRow(db, agreementId);
  const before = WHO_KINDS.has(whoKind) ? await countOpenings(db, agreementId, personId, whoKind) : 0;
  const details = await readPath(db, reader);
  if (details == null) return;
  if (whoKind !== 'look-inside visitor' && isParty(agreement, personId)) return;
  const after = WHO_KINDS.has(whoKind) ? await countOpenings(db, agreementId, personId, whoKind) : 0;
  if (after <= before) throw new GuardError(RULE, 'agreement details reached someone outside it without an opening being recorded');
}
