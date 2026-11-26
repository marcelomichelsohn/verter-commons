// Random tokens and their hashes, with Web Crypto (the same in the Worker and in tests).

// 32 random bytes as URL-safe base64: long enough that nobody can guess one.
export function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Only this hash is stored, never the token itself.
export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const nowIso = () => new Date().toISOString();
export const inMinutes = (minutes) => new Date(Date.now() + minutes * 60_000).toISOString();
