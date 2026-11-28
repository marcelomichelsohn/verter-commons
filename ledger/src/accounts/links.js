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

// Returns the link's email while it works (for its minutes after it was sent), or null when
// it has expired or is unknown. Opening the link signs you in and doesn't use it up: some
// email programs open links on their own to check them, and that must not spend the link
// before the person clicks it (Marcelo, 28/11: the link goes straight to your page).
export const signInLinkEmail = async (db, token) => {
  if (!token) return null;
  const row = await lookup(db, token);
  return row ? row.email : null;
};
