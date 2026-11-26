// The check for every agreement route: someone who is not one of the two people gets
// exactly the page an agreement that doesn't exist gives, and nothing changes in the
// records. Throws the openings rule's GuardError otherwise, so the wrong case runner
// can tell this check from any other failure.
import { GuardError } from '../../src/guards/index.js';

// Every route of these modules whose path carries an agreement id.
export const agreementIdRoutes = (modules) => modules.flatMap((m) => m.routes).filter((r) => r.path.includes(':id'));

const TABLES = ['agreement', 'agreement_version', 'signature', 'entry', 'report', 'opening'];
async function counts(db) {
  const out = {};
  for (const table of TABLES) out[table] = (await db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first()).n;
  return JSON.stringify(out);
}

//   b          the outsider's browser (signed in as someone else, or not signed in)
//   route      { method, path }
//   realId     an agreement the outsider is not part of
//   missingId  an id no agreement has
export async function assertOutsiderRefused(db, b, route, { realId, missingId }) {
  const what = `${route.method} ${route.path}`;
  const send = (id) => {
    const path = route.path.replace(':id', String(id));
    return route.method === 'POST' ? b.post(path, {}) : b.get(path);
  };
  const before = await counts(db);
  const missing = await send(missingId);
  const real = await send(realId);
  const [missingBody, realBody] = [await missing.text(), await real.text()];
  if (real.status !== missing.status || realBody !== missingBody) {
    throw new GuardError('must-never 1', `${what} answered an outsider differently from an agreement that doesn't exist`);
  }
  if (real.status < 400) throw new GuardError('must-never 1', `${what} did not refuse an outsider`);
  if (await counts(db) !== before) throw new GuardError('must-never 1', `${what} changed the records for an outsider`);
}
