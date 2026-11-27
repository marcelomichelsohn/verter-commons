// Creating and finding people. Roles are columns on person: is_provider, is_client,
// is_market, is_admin.

export const normalizeEmail = (email) => String(email ?? '').trim().toLowerCase();

// Enough to catch a typo; the link sent to it is the real check.
export const looksLikeEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;

const isAdminEmail = (env, email) => {
  const admin = normalizeEmail(env.ADMIN_EMAIL);
  return admin !== '' && admin === email;
};

// A made-up person's account is made with an address in the plus form of the admin's
// email (admin+name@...): the label is set when the account is made, so nobody has to
// remember to mark it.
export const isMadeUpEmail = (env, email) => {
  const [local, domain] = normalizeEmail(env.ADMIN_EMAIL).split('@');
  if (!local || !domain) return false;
  const e = normalizeEmail(email);
  return e.startsWith(`${local}+`) && e.endsWith(`@${domain}`) && e.length > local.length + domain.length + 2;
};

export const findByEmail = (db, email) =>
  db.prepare('SELECT * FROM person WHERE email = ?').bind(normalizeEmail(email)).first();

export const findById = (db, id) =>
  db.prepare('SELECT * FROM person WHERE id = ?').bind(id).first();

// role: 'provider' | 'client' | 'market'. letInBy stays null for a provider who signed up alone.
export async function createPerson(db, env, { firstName, lastName, email, role, letInBy = null }) {
  const e = normalizeEmail(email);
  const res = await db.prepare(
    `INSERT INTO person (first_name, last_name, email, is_provider, is_client, is_market, is_admin, let_in_by, made_up)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    firstName, lastName, e,
    role === 'provider' ? 1 : 0, role === 'client' ? 1 : 0, role === 'market' ? 1 : 0,
    isAdminEmail(env, e) ? 1 : 0, letInBy, isMadeUpEmail(env, e) ? 1 : 0,
  ).run();
  return findById(db, res.meta.last_row_id);
}

// The admin flag follows ADMIN_EMAIL for an account made before it was set.
export async function applyAdminFlag(db, env, person) {
  if (person.is_admin === 1 || !isAdminEmail(env, person.email)) return person;
  await db.prepare('UPDATE person SET is_admin = 1 WHERE id = ?').bind(person.id).run();
  return { ...person, is_admin: 1 };
}

export const ROLE_COLUMN = { provider: 'is_provider', client: 'is_client', market: 'is_market' };

export async function addRole(db, personId, role) {
  const column = ROLE_COLUMN[role];
  if (!column) throw new TypeError('unknown role');
  await db.prepare(`UPDATE person SET ${column} = 1 WHERE id = ?`).bind(personId).run();
}
