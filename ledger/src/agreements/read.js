// The one door to an agreement's records for its pages. openForParty and openForAdmin go
// through openAgreement (src/guards/), which lets in the two people, and the admin only
// after writing an opening; everything else here takes what one of them returned, so no
// record is read before that check has run.
import { openAgreement, GuardError } from '../guards/index.js';
import { findById } from '../accounts/people.js';
import { today } from '../pages/format.js';

// The rule openAgreement names when it refuses a reader (src/guards/openings.js).
const OPENINGS_RULE = 'must-never 1';

const agreementId = (text) => (/^[1-9]\d{0,15}$/.test(text ?? '') ? Number(text) : null);

// For one of the two people: { agreement, inForce, provider, client, me, other, role }.
// For anyone else, signed in or not, and for an agreement that doesn't exist: null,
// so the page can't tell the two apart. The id is the route's :id unless given.
export async function openForParty(ctx, idText = ctx.params.id) {
  const id = agreementId(String(idText ?? ''));
  if (id === null || !ctx.person) return null;
  let opened;
  try {
    opened = await openAgreement(ctx.db, { personId: ctx.person.id, agreementId: id });
  } catch (e) {
    if (e instanceof GuardError && e.rule === OPENINGS_RULE) return null;
    throw e;
  }
  const { agreement, version } = opened;
  const provider = await findById(ctx.db, agreement.provider_id);
  const client = await findById(ctx.db, agreement.client_id);
  const role = agreement.provider_id === ctx.person.id ? 'provider' : 'client';
  return {
    agreement,
    inForce: version,
    provider,
    client,
    role,
    me: role === 'provider' ? provider : client,
    other: role === 'provider' ? client : provider,
  };
}

// For the admin, who is not one of the two people: openAgreement writes the opening
// before it returns anything. Same shape as openForParty, with role, me and other null,
// plus the opening's id. null for an agreement that doesn't exist.
export async function openForAdmin(ctx, idText) {
  const id = agreementId(String(idText ?? ''));
  if (id === null || !ctx.person) return null;
  let opened;
  try {
    opened = await openAgreement(ctx.db, { personId: ctx.person.id, agreementId: id, whoKind: 'admin' });
  } catch (e) {
    if (e instanceof GuardError && e.rule === OPENINGS_RULE) return null;
    throw e;
  }
  const { agreement, version, openingId } = opened;
  return {
    agreement,
    inForce: version,
    provider: await findById(ctx.db, agreement.provider_id),
    client: await findById(ctx.db, agreement.client_id),
    role: null,
    me: null,
    other: null,
    openingId,
  };
}

// Every version, oldest first, each with its signatures: [{ ...row, signatures: [{ person_id, signed_at }] }].
export async function versionsOf(db, opened) {
  const { results: versions } = await db.prepare(
    'SELECT * FROM agreement_version WHERE agreement_id = ? ORDER BY version',
  ).bind(opened.agreement.id).all();
  const { results: signatures } = await db.prepare(
    `SELECT s.version_id, s.person_id, s.signed_at FROM signature s
       JOIN agreement_version v ON v.id = s.version_id
      WHERE v.agreement_id = ? ORDER BY s.signed_at, s.id`,
  ).bind(opened.agreement.id).all();
  return versions.map((v) => ({ ...v, signatures: signatures.filter((s) => s.version_id === v.id) }));
}

// The version waiting for signatures (newer than the one in force), or null. Only one
// can wait at a time.
export const waitingVersion = (opened, versions) => {
  const inForceNumber = opened.inForce ? opened.inForce.version : 0;
  return versions.filter((v) => v.version > inForceNumber).at(-1) ?? null;
};

export async function entriesOf(db, opened) {
  const { results } = await db.prepare(
    'SELECT * FROM entry WHERE agreement_id = ? ORDER BY on_date, id',
  ).bind(opened.agreement.id).all();
  return results;
}

// Units of this agreement sitting in open marketplace listings: listed and not sold
// yet. They count against what is left (money/units.js), so a listing can't offer units
// the provider has since used or given, and the reverse.
export async function listedUnitsOf(db, opened) {
  const row = await db.prepare(
    'SELECT COALESCE(SUM(units_left), 0) AS units FROM listing WHERE agreement_id = ? AND closed_at IS NULL',
  ).bind(opened.agreement.id).first();
  return row.units;
}

// The entries that count: not replaced by a correction and not a removal. A correction
// is an entry that points at the one it replaces (corrects_id); a removal is a correction
// with removed = 1, and counts for nothing.
export function liveEntries(entries) {
  const replaced = new Set(entries.filter((e) => e.corrects_id != null).map((e) => e.corrects_id));
  return entries.filter((e) => e.removed !== 1 && !replaced.has(e.id));
}

// The earlier figures of each report sent again: { [report_id]: [rows, oldest first] }.
export async function earlierReportsOf(db, opened) {
  const { results } = await db.prepare(
    `SELECT e.* FROM report_earlier e JOIN report r ON r.id = e.report_id
      WHERE r.agreement_id = ? ORDER BY e.replaced_at, e.id`,
  ).bind(opened.agreement.id).all();
  const out = {};
  for (const row of results) (out[row.report_id] ??= []).push(row);
  return out;
}

export async function reportsOf(db, opened) {
  const { results } = await db.prepare(
    'SELECT * FROM report WHERE agreement_id = ? ORDER BY period',
  ).bind(opened.agreement.id).all();
  return results;
}


// 'withdrawn' | 'waiting' | 'waiting_outside' | 'change_waiting' | 'ended' | 'in_force'.
// An agreement ends on its end date; the ledger has no other record of an ending.
export function stateOf(opened, versions, env) {
  if (versions.length === 0) return 'withdrawn';
  if (!opened.inForce) return opened.agreement.signed_outside_on ? 'waiting_outside' : 'waiting';
  if (waitingVersion(opened, versions)) return 'change_waiting';
  if (opened.inForce.end_date && opened.inForce.end_date < today(env)) return 'ended';
  return 'in_force';
}

// Wraps a route handler for /agreements/:id/...: one of the two people gets
// handler(ctx, opened); anyone else gets the not-found page, the same page an
// agreement that doesn't exist gives.
export function forParty(handler, notFound) {
  return async (ctx) => {
    const opened = await openForParty(ctx);
    if (!opened) return notFound(ctx);
    return handler(ctx, opened);
  };
}
