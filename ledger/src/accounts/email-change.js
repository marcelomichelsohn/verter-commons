// Changing the email a person signs in with. The new address gets a link; the email
// changes only when that link is opened, so nobody can move an account to an address
// they can't read. Only the token's hash is stored, as with sign-in links.
import { randomToken, sha256Hex, nowIso, inMinutes } from './tokens.js';

export const EMAIL_CHANGE_MINUTES = 60;
// At most this many links per person in an hour: the form can't be used to send mail
// to any address over and over.
export const EMAIL_CHANGES_PER_HOUR = 3;

export async function tooManyEmailChanges(db, personId) {
  const since = new Date(Date.now() - 60 * 60_000).toISOString();
  const row = await db.prepare('SELECT COUNT(*) AS n FROM email_change WHERE person_id = ? AND created_at > ?')
    .bind(personId, since).first();
  return row.n >= EMAIL_CHANGES_PER_HOUR;
}

// Returns the link to send to the new address.
export async function issueEmailChange(db, origin, personId, newEmail) {
  const token = randomToken();
  await db.prepare('INSERT INTO email_change (token_hash, person_id, new_email, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256Hex(token), personId, newEmail, inMinutes(EMAIL_CHANGE_MINUTES)).run();
  return `${origin}/settings/email?token=${encodeURIComponent(token)}`;
}

// Opens the link: changes the email and returns { personId, oldEmail, newEmail }; or
// { taken: true } when someone else signed up with that address meanwhile; or null when
// the link has expired, was used, or is unknown.
export async function useEmailChange(db, token) {
  if (!token) return null;
  const now = nowIso();
  const row = await db.prepare(
    `SELECT c.person_id, c.new_email, p.email AS old_email FROM email_change c JOIN person p ON p.id = c.person_id
      WHERE c.token_hash = ? AND c.used_at IS NULL AND c.expires_at > ?`,
  ).bind(await sha256Hex(token), now).first();
  if (!row) return null;
  if (row.new_email === row.old_email) return { personId: row.person_id, oldEmail: row.old_email, newEmail: row.new_email };
  const owner = await db.prepare('SELECT id FROM person WHERE email = ?').bind(row.new_email).first();
  if (owner) return { taken: true };
  await db.batch([
    db.prepare('UPDATE person SET email = ? WHERE id = ?').bind(row.new_email, row.person_id),
    db.prepare('UPDATE email_change SET used_at = ? WHERE token_hash = ?').bind(now, await sha256Hex(token)),
  ]);
  return { personId: row.person_id, oldEmail: row.old_email, newEmail: row.new_email };
}
