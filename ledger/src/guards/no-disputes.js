// Must-never 8: the system never steps into a dispute between the two people, so the
// database has nowhere to keep one, nor a score of anyone.
import { GuardError } from './guard-error.js';

const RULE = 'must-never 8';
const DISPUTE_WORDS = /^(disputes?|disputed|rulings?|arbitrations?|arbitrators?|arbiters?|arbitrate|verdicts?|mediations?|scores?|ratings?|rated|stars?)$/;

const words = (name) => name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

export async function assertNoDisputeMachinery(db) {
  const { results: tables } = await db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*'",
  ).all();
  for (const { name } of tables) {
    if (words(name).some((w) => DISPUTE_WORDS.test(w))) throw new GuardError(RULE, `table "${name}" looks like dispute or score machinery`);
    const { results: cols } = await db.prepare('SELECT name FROM pragma_table_info(?)').bind(name).all();
    for (const c of cols) {
      if (words(c.name).some((w) => DISPUTE_WORDS.test(w))) {
        throw new GuardError(RULE, `column "${name}.${c.name}" looks like dispute or score machinery`);
      }
    }
  }
}
