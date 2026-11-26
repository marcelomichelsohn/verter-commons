// A real D1 database for tests: Miniflare (it comes with wrangler) runs workerd with an
// in-memory D1, and the SQL in schema/ is applied in file order.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

const SCHEMA_DIR = fileURLToPath(new URL('../../schema/', import.meta.url));

// Splits a migration into statements, keeping a trigger's BEGIN ... END together.
export function statements(sql) {
  const out = [];
  let current = [];
  let inBlock = false;
  for (const raw of sql.split('\n')) {
    const line = raw.replace(/--.*$/, '').trimEnd();
    if (!line.trim()) continue;
    current.push(line);
    if (/^\s*CREATE\s+TRIGGER\b/i.test(line)) inBlock = true;
    const ends = inBlock ? /^\s*END;\s*$/i.test(line) : /;\s*$/.test(line);
    if (ends) {
      out.push(current.join('\n').replace(/;\s*$/, ''));
      current = [];
      inBlock = false;
    }
  }
  if (current.length) throw new Error('migration ends in the middle of a statement');
  return out;
}

export async function applySchema(db) {
  const files = readdirSync(SCHEMA_DIR).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();
  for (const f of files) {
    const sql = readFileSync(SCHEMA_DIR + f, 'utf8');
    await db.batch(statements(sql).map((s) => db.prepare(s)));
  }
}

// A fresh database with the schema applied, and a file bucket like the Worker's FILES.
// Call dispose() when done.
export async function freshDb({ withSchema = true } = {}) {
  // The Miniflare that comes with this wrangler takes a new options shape; wrangler
  // itself passes the documented one through convertV4MiniflareOptions, and so do we.
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: 'export default { fetch() { return new Response(null, { status: 204 }); } };',
    compatibilityDate: '2026-11-20',
    d1Databases: { DB: 'test-ledger' },
    r2Buckets: { FILES: 'test-files' },
  }));
  const db = await mf.getD1Database('DB');
  const files = await mf.getR2Bucket('FILES');
  if (withSchema) await applySchema(db);
  return { db, files, dispose: () => mf.dispose() };
}
