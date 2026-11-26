// Sessions: a random id in an HttpOnly cookie; the database keeps only its hash.
import { randomToken, sha256Hex, nowIso, inMinutes } from './tokens.js';

export const COOKIE = 'session';
export const SESSION_DAYS = 30;

function cookieValue(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

function cookie(request, value, maxAge) {
  // Secure only over https, so the cookie still works on http://localhost.
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

// Returns the Set-Cookie header value for the new session.
export async function startSession(db, request, personId) {
  const id = randomToken();
  await db.prepare('INSERT INTO session (id_hash, person_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256Hex(id), personId, inMinutes(SESSION_DAYS * 24 * 60)).run();
  return cookie(request, id, SESSION_DAYS * 24 * 60 * 60);
}

// The signed-in person, or null.
export async function sessionPerson(db, request) {
  const id = cookieValue(request, COOKIE);
  if (!id) return null;
  return db.prepare(
    `SELECT p.* FROM session s JOIN person p ON p.id = s.person_id
      WHERE s.id_hash = ? AND s.expires_at > ?`,
  ).bind(await sha256Hex(id), nowIso()).first();
}

// Returns the Set-Cookie header value that clears the cookie.
export async function endSession(db, request) {
  const id = cookieValue(request, COOKIE);
  if (id) await db.prepare('DELETE FROM session WHERE id_hash = ?').bind(await sha256Hex(id)).run();
  return cookie(request, '', 0);
}
