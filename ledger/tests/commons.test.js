import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  fields, defaults, rules, neverHappens, versionFields, RULE_FILES, AGREEMENT_LEVEL_FIELDS,
  parseFields, parseDefaults, parseRules, parseNeverHappens, alphaWarning,
} from '../src/commons.js';
import { MADE_UP_NOTICE } from '../src/guards/made-up-notice.js';
import { freshDb } from './helpers/db.js';

const RULES_DIR = fileURLToPath(new URL('../../commons/rules/', import.meta.url));

describe('the commons files parse', () => {
  it('reads every field with a key, a known kind and a date', () => {
    const f = fields();
    expect(f.length).toBeGreaterThan(0);
    for (const x of f) {
      expect(x.key).toMatch(/^[a-z_]+$/);
      expect(x.label).not.toBe('');
      expect(x.inForceSince).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('imports every file in commons/rules/', () => {
    const onDisk = readdirSync(RULES_DIR).filter((f) => f.endsWith('.md')).sort();
    expect(Object.keys(RULE_FILES).sort()).toEqual(onDisk);
  });

  it('gives every default a field that exists', () => {
    const keys = new Set(fields().map((f) => f.key));
    for (const k of Object.keys(defaults())) expect(keys.has(k)).toBe(true);
  });

  it('dates every rule', () => {
    for (const r of rules()) expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('numbers the must-nevers, and the alpha warning carries the made-up notice the code checks', () => {
    const list = neverHappens();
    list.forEach((m, i) => expect(m.number).toBe(i + 1));
    expect(alphaWarning().short).toContain(MADE_UP_NOTICE);
  });
});

describe('a broken commons file fails loudly', () => {
  it('a field line without a date', () => {
    expect(() => parseFields('- **Price** (`price`, money): what it costs.')).toThrow(/date/);
  });
  it('a field line it can not read', () => {
    expect(() => parseFields('- Price is money. in force since: 2026-12-01')).toThrow(/not a field line/);
  });
  it('an unknown kind', () => {
    expect(() => parseFields('- **Price** (`price`, colour): x. in force since: 2026-12-01')).toThrow(/unknown kind/);
  });
  it('a rule line without a date in a file where every item is a rule', () => {
    expect(() => parseRules('hard-lines.md', '- No one owns the ledger.')).toThrow(/date/);
    expect(() => parseDefaults('- The share is counted on revenue.')).toThrow(/date/);
  });
  it('a date that is not real or not at the end', () => {
    expect(() => parseRules('hard-lines.md', '- A rule. in force since: 2026-02-31')).toThrow(/real date/);
    expect(() => parseRules('hard-lines.md', '- A rule. in force since: 13/11/2026')).toThrow(/yyyy-mm-dd/);
  });
  it('must-nevers out of order', () => {
    expect(() => parseNeverHappens('1. A. in force since: 2026-12-01\n3. B. in force since: 2026-12-01')).toThrow(/expected number 2/);
  });
});

describe('the schema matches the agreement form', () => {
  let db, dispose;
  beforeAll(async () => ({ db, dispose } = await freshDb()));
  afterAll(() => dispose());

  const columns = async (table) => (await db.prepare('SELECT name FROM pragma_table_info(?)').bind(table).all())
    .results.map((r) => r.name);

  it('has a column in agreement_version for every field key', async () => {
    const cols = new Set(await columns('agreement_version'));
    for (const f of versionFields()) expect(cols.has(f.key), f.key).toBe(true);
  });

  it('keeps the agreement-level fields on agreement', async () => {
    const cols = new Set(await columns('agreement'));
    for (const k of AGREEMENT_LEVEL_FIELDS) expect(cols.has(k), k).toBe(true);
    expect(fields().some((f) => AGREEMENT_LEVEL_FIELDS.has(f.key))).toBe(true);
  });
});
