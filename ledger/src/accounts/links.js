// Sign-in links and how any link (sign-in or invitation) reaches a person.
import { signInLinkDelivery } from '../guards/index.js';
import { mailIsSetUp, sendMail } from '../mail.js';
import { randomToken, sha256Hex, nowIso, inMinutes } from './tokens.js';

export const SIGN_IN_MINUTES = 15;
// An invitation is sent to someone who may not be waiting for it, so it lasts longer.
export const INVITATION_DAYS = 7;

// 'log' | 'email' | 'not set up'. Decided only by the sign-in-link guard; asked before
// anything is written, so a ledger without email doesn't make links nobody can get.
export function howLinksGo(env, requestUrl) {
  const how = signInLinkDelivery(env, requestUrl);
  if (how === 'email' && !mailIsSetUp(env)) return 'not set up';
  return how;
}

// Sends one link. On the log path, prints one line: the email and the link, nothing else.
// Throws MailError when the email service refuses.
export async function deliverLink(env, requestUrl, { to, link, subject, text }) {
  const how = howLinksGo(env, requestUrl);
  if (how === 'log') {
    console.log(`link for ${to}: ${link}`);
    return how;
  }
  if (how === 'not set up') throw new Error('deliverLink called without a way to send');
  await sendMail(env, { to, subject, text });
  return how;
}

// At most this many sign-in links per email in that many minutes. Past it, the page reads
// the same and no email goes out: the links already sent still work until they expire.
export const SIGN_IN_LINKS_PER_WINDOW = 3;

export async function tooManyRecentLinks(db, email) {
  const since = new Date(Date.now() - SIGN_IN_MINUTES * 60_000).toISOString();
  const row = await db.prepare('SELECT COUNT(*) AS n FROM sign_in_token WHERE email = ? AND created_at > ?')
    .bind(email, since).first();
  return row.n >= SIGN_IN_LINKS_PER_WINDOW;
}

// Returns the link to send. Only the token's hash is stored.
export async function issueSignInLink(db, origin, email) {
  const token = randomToken();
  await db.prepare('INSERT INTO sign_in_token (token_hash, email, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256Hex(token), email, inMinutes(SIGN_IN_MINUTES)).run();
  return `${origin}/sign-in/link?token=${encodeURIComponent(token)}`;
}

const lookup = async (db, token) => db.prepare(
  'SELECT email FROM sign_in_token WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?',
).bind(await sha256Hex(token), nowIso()).first();

// True when the link can still be used. Opening the link only shows a button: some
// email programs open links on their own, and that must not use the link up.
export const signInLinkIsValid = async (db, token) => Boolean(token && await lookup(db, token));

// Uses the link up and returns its email, or null when it is used, expired or unknown.
// One UPDATE does the check and the marking, so the same link can't sign in twice.
export async function useSignInLink(db, token) {
  if (!token) return null;
  const now = nowIso();
  const row = await db.prepare(
    `UPDATE sign_in_token SET used_at = ?1
      WHERE token_hash = ?2 AND used_at IS NULL AND expires_at > ?1
      RETURNING email`,
  ).bind(now, await sha256Hex(token)).first();
  return row ? row.email : null;
}
