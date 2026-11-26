// Must-never 4: no agreement changes without both people signing; every new version
// shows what changed.
import { GuardError } from './guard-error.js';
import { versionDiff, canonical } from '../money/version-diff.js';

const RULE = 'must-never 4';

async function partiesOf(db, agreementId) {
  const a = await db.prepare('SELECT provider_id, client_id FROM agreement WHERE id = ?').bind(agreementId).first();
  if (!a) throw new GuardError(RULE, 'no such agreement');
  return a;
}

// Throws unless the version is signed by exactly its agreement's two people and,
// after version 1, its stored diff is what actually changed (and something did).
export async function assertBothSigned(db, versionId) {
  const v = await db.prepare('SELECT * FROM agreement_version WHERE id = ?').bind(versionId).first();
  if (!v) throw new GuardError(RULE, 'no such version');
  const { provider_id, client_id } = await partiesOf(db, v.agreement_id);
  const { results } = await db.prepare('SELECT person_id FROM signature WHERE version_id = ?').bind(versionId).all();
  const signers = new Set(results.map((r) => r.person_id));
  for (const s of signers) {
    if (s !== provider_id && s !== client_id) throw new GuardError(RULE, 'signed by someone outside the agreement');
  }
  if (!signers.has(provider_id) || !signers.has(client_id)) {
    throw new GuardError(RULE, 'a version needs both signatures before it is in force');
  }
  if (v.version > 1) {
    if (v.diff === null || v.diff === undefined || v.diff === '') throw new GuardError(RULE, 'a new version must show what changed');
    const prev = await db.prepare('SELECT * FROM agreement_version WHERE agreement_id = ? AND version = ?')
      .bind(v.agreement_id, v.version - 1).first();
    if (!prev) throw new GuardError(RULE, 'the previous version is missing');
    const actual = versionDiff(prev, v);
    if (Object.keys(actual).length === 0) throw new GuardError(RULE, 'a new version must change something');
    let stored;
    try { stored = JSON.parse(v.diff); } catch { throw new GuardError(RULE, 'the stored diff is not readable'); }
    if (canonical(stored) !== canonical(actual)) throw new GuardError(RULE, 'the stored diff does not match what changed');
  }
}

// The latest version both people signed, or null when none is in force yet.
// The pages read an agreement's terms only through this.
export async function versionInForce(db, agreementId) {
  const { provider_id, client_id } = await partiesOf(db, agreementId);
  const v = await db.prepare(
    `SELECT v.* FROM agreement_version v
      WHERE v.agreement_id = ?1
        AND EXISTS (SELECT 1 FROM signature s WHERE s.version_id = v.id AND s.person_id = ?2)
        AND EXISTS (SELECT 1 FROM signature s WHERE s.version_id = v.id AND s.person_id = ?3)
      ORDER BY v.version DESC LIMIT 1`,
  ).bind(agreementId, provider_id, client_id).first();
  if (!v) return null;
  await assertBothSigned(db, v.id);
  return v;
}
