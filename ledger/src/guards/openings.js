// Must-never 1: no one other than the two people in an agreement can open it through
// the system without the system recording who did and when.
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

// Every opening in the ledger, newest first, for the admin's page: the two first names of
// the agreement, who opened it and when. Nothing else from inside the agreement. The two
// people aren't shown openings (decision of 26 November 2026: an email will tell them,
// not built yet).
export async function listAllOpenings(db, { personId }) {
  const p = personId == null ? null : await db.prepare('SELECT is_admin FROM person WHERE id = ?').bind(personId).first();
  if (!p || p.is_admin !== 1) throw new GuardError(RULE, 'only the admin lists the openings');
  const { results } = await db.prepare(
    `SELECT o.agreement_id, o.who_kind, o.opened_at, w.first_name AS who_first_name, w.made_up AS who_made_up,
            pr.first_name AS provider_first_name, pr.made_up AS provider_made_up,
            cl.first_name AS client_first_name, cl.made_up AS client_made_up
       FROM opening o
       JOIN agreement a ON a.id = o.agreement_id
       JOIN person pr ON pr.id = a.provider_id
       JOIN person cl ON cl.id = a.client_id
       LEFT JOIN person w ON w.id = o.who_id
      ORDER BY o.opened_at DESC, o.id DESC`,
  ).all();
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
