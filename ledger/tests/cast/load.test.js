// The made-up cast loaded into a fresh ledger (cast/tools/load.js), checked before it
// goes anywhere: every agreement passes the site's own form, every number on the
// homepage matches cast.json worked out separately here, every share paid is the share
// the site works out for that month, and every page each person can open answers
// without an error.
//
// With CAST_SQL_OUT and CAST_REAL_PEOPLE set, it also writes the SQL for the live
// database to CAST_SQL_OUT, using the real accounts' rows in CAST_REAL_PEOPLE (a file
// outside this repository).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { castSql, versionRowFor } from '../../../cast/tools/load.js';
import { setup, browser, sessionFor, ADMIN_EMAIL } from '../helpers/worker.js';
import { networkPayload } from '../../src/pages/network.js';
import { versionInForce } from '../../src/guards/index.js';
import { paidAndOwed, sharesByMonth } from '../../src/money/paid-and-owed.js';
import { amountsOf } from '../../src/agreements/terms-form.js';

const cast = JSON.parse(readFileSync(new URL('../../../cast/cast.json', import.meta.url), 'utf8'));
const NOW = new Date('2026-11-28T15:00:00Z');
const DAY = 86400000;

const TEST_REAL = [
  { id: 1, first_name: 'Marcelo', last_name: 'Plimbaroo', email: 'marcelo@example.test', is_provider: 1, is_client: 0, is_market: 0, is_admin: 0, let_in_by: null, made_up: 0, cast_key: 'marcelo' },
  { id: 2, first_name: 'Commons', last_name: 'Vostrabble', email: ADMIN_EMAIL, is_provider: 1, is_client: 0, is_market: 0, is_admin: 1, let_in_by: null, made_up: 0, cast_key: null },
];

// The homepage totals, worked out from cast.json alone (money/totals.js says what counts).
function expectedTotals(now) {
  const within = (day) => { const t = Date.parse(day); return t <= now.getTime() && t > now.getTime() - 30 * DAY; };
  const soldWithin = (day) => { const t = Date.parse(`${day}T14:00:00.000Z`); return t <= now.getTime() && t > now.getTime() - 30 * DAY; };
  let direct = 0; let share = 0; let goods = 0;
  for (const a of cast.agreements) {
    direct += a.records.installments.filter((x) => within(x.on)).reduce((s, x) => s + x.amount, 0);
    share += a.records.share_payments.reduce((s, x) => s + x.amount, 0);
    goods += a.records.units.filter((x) => within(x.on)).reduce((s, x) => s + x.units * a.goods_unit_price, 0);
  }
  goods += cast.sales.filter((s) => soldWithin(s.sold_on)).reduce((s, x) => s + x.price, 0);
  const pairs = new Set();
  const pair = (a, b) => [a, b].sort().join(':');
  for (const a of cast.agreements) pairs.add(pair(a.provider, a.client));
  for (const s of cast.sales) pairs.add(pair(cast.listings.find((l) => l.id === s.listing).seller, s.buyer));
  const people = new Set([...pairs].flatMap((p) => p.split(':')));
  return { directPaymentsLastMonth: direct, revenueSharePayments: share, goodsLastMonth: goods, connections: pairs.size, people: people.size };
}

describe('the made-up cast, loaded', () => {
  let db; let env; let dispose; let loaded;
  beforeAll(async () => {
    ({ db, env, dispose } = await setup());
    loaded = castSql(cast, { adminEmail: ADMIN_EMAIL, realPeople: TEST_REAL });
    await db.batch(loaded.sql.map((s) => db.prepare(s)));
  });
  afterAll(() => dispose());

  it('every agreement passes the form the site runs, with the totals the cast says', () => {
    for (const a of cast.agreements) {
      const v = versionRowFor(a);
      expect(v.errors, `agreement ${a.nn}`).toEqual([]);
      const { total, goods, share } = amountsOf(v.row);
      expect(total, `agreement ${a.nn} total`).toBe(a.not_in_money_total);
      expect(goods, `agreement ${a.nn} goods`).toBe((a.goods_units ?? 0) * (a.goods_unit_price ?? 0));
      expect(share, `agreement ${a.nn} share`).toBe(a.share_cap ?? 0);
      expect(v.stored.monthly_fee ?? null, `agreement ${a.nn} fee`).toBe(null);
    }
  });

  it('writes every person, agreement, listing and sale once', async () => {
    const n = async (table) => (await db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first()).n;
    expect(await n('person')).toBe(cast.people.filter((p) => !p.real).length + TEST_REAL.length);
    expect(await n('agreement')).toBe(cast.agreements.length);
    expect(await n('signature')).toBe(cast.agreements.length * 2);
    expect(await n('listing')).toBe(cast.listings.length);
    expect(await n('sale')).toBe(cast.sales.length);
    expect(await n('voucher')).toBe(cast.sales.length);
    expect(await n('impression')).toBe(cast.impressions.length);
    expect(await n('contribution')).toBe(cast.contributions.length);
    expect((await db.prepare('SELECT COUNT(*) AS n FROM person WHERE made_up = 1').first()).n).toBe(cast.people.filter((p) => !p.real).length);
  });

  it('shows on the homepage exactly the totals worked out from cast.json', async () => {
    const payload = await networkPayload(db, NOW);
    const want = expectedTotals(NOW);
    expect(payload.totals).toEqual({
      directPaymentsLastMonth: want.directPaymentsLastMonth,
      revenueSharePayments: want.revenueSharePayments,
      goodsLastMonth: want.goodsLastMonth,
      connections: want.connections,
    });
    expect(payload.people.length).toBe(want.people);
    expect(payload.links.length).toBe(want.connections);
  });

  it('pays each month exactly the share the site works out, and never more than is owed', async () => {
    for (const a of cast.agreements) {
      const id = loaded.agreementId.get(a.nn);
      const version = await versionInForce(db, id);
      const { results: entries } = await db.prepare('SELECT * FROM entry WHERE agreement_id = ?').bind(id).all();
      const { results: reports } = await db.prepare('SELECT * FROM report WHERE agreement_id = ?').bind(id).all();
      const listed = (await db.prepare('SELECT COALESCE(SUM(units_left), 0) AS n FROM listing WHERE agreement_id = ? AND closed_at IS NULL').bind(id).first()).n;
      const p = paidAndOwed({ version, entries, reports, listed });
      const paidMoney = a.records.installments.reduce((s, x) => s + x.amount, 0);
      expect(p.money.paid, `agreement ${a.nn} money`).toBe(paidMoney);
      expect(p.money.left, `agreement ${a.nn} money left`).toBe(a.money_part - paidMoney);
      if (a.share_cap) {
        const paidShare = a.records.share_payments.reduce((s, x) => s + x.amount, 0);
        expect(p.share.left, `agreement ${a.nn} share left`).toBe(a.share_cap - paidShare);
        for (const m of sharesByMonth({ version, reports, entries })) {
          const paid = a.records.share_payments.find((x) => x.for === m.period)?.amount ?? 0;
          expect(paid, `agreement ${a.nn} share for ${m.period}`).toBe(m.share);
        }
      }
      if (a.goods_units) expect(p.goods.left, `agreement ${a.nn} units left`).toBeGreaterThanOrEqual(0);
    }
  });

  it('opens every page each person can see, with no error', { timeout: 600000 }, async () => {
    const visitor = browser(env);
    for (const path of ['/', '/look-inside', '/providers', '/docs', '/ledger']) {
      expect((await visitor.get(path)).status, path).toBeLessThan(500);
    }
    const ids = [...loaded.ids.values()];
    for (const id of ids) {
      const b = browser(env);
      b.cookie = await sessionFor(db, id);
      const get = async (path) => {
        const res = await b.get(path);
        expect(res.status, `person ${id} ${path}`).toBeLessThan(500);
        return res;
      };
      await b.post('/terms');
      for (const path of ['/me', '/agreements', '/messages', '/purchases', '/sales', '/deliveries', '/marketplace', '/contribute', `/people/${id}/impressions`]) await get(path);
    }
    for (const a of cast.agreements) {
      const id = loaded.agreementId.get(a.nn);
      for (const who of [a.provider, a.client]) {
        const b = browser(env);
        b.cookie = await sessionFor(db, loaded.ids.get(who));
        await b.post('/terms');
        for (const path of ['', '/payments', '/reports', '/listings']) {
          const res = await b.get(`/agreements/${id}${path}`);
          expect(res.status, `agreement ${a.nn}${path} as ${who}`).toBe(200);
        }
      }
    }
  });

  it('says on each made-up agreement that its dates are invented, not that it came before the rules', async () => {
    const { words } = await import('../../src/commons.js');
    const { escapeHtml } = await import('../../src/guards/made-up-notice.js');
    const t = words('agreements');
    const before = escapeHtml(t('rules_after_intro', { date: 'X' }).split('X')[1]);
    for (const a of cast.agreements) {
      const b = browser(env);
      b.cookie = await sessionFor(db, loaded.ids.get(a.provider));
      await b.post('/terms');
      const body = await (await b.get(`/agreements/${loaded.agreementId.get(a.nn)}`)).text();
      expect(body, `agreement ${a.nn}`).toContain(escapeHtml(t('rules_after_made_up')));
      expect(body, `agreement ${a.nn}`).not.toContain(before);
    }
  });

  it('writes the SQL for the live database when asked', () => {
    const out = process.env.CAST_SQL_OUT;
    const realFile = process.env.CAST_REAL_PEOPLE;
    if (!out || !realFile) return;
    const realPeople = JSON.parse(readFileSync(realFile, 'utf8'));
    const admin = realPeople.find((p) => p.is_admin === 1);
    const { sql } = castSql(cast, { adminEmail: admin.email, realPeople });
    writeFileSync(out, `${sql.join('\n')}\n`);
  });
});
