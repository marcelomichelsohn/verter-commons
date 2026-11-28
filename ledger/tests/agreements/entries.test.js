// Payments and units, on their own page: who recorded each line is shown, units never go
// below zero, payments never above what is left, a 'sale' can't be recorded by hand,
// nothing is recorded before a version is in force or dated before it was signed, and a
// correction keeps the line it replaces.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, shown } from '../helpers/worker.js';
import { providerAndClient, agreementInForce, writeAgreement, section, figures, installmentRows, entryRowsOf } from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';
import { formatDate, today } from '../../src/pages/format.js';

const t = words('agreements');

let env, dispose, log, p, id, day;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  p = await providerAndClient(env, log);
  id = await agreementInForce(p, { goods_units: '5' });
  day = today(env);
});
afterAll(async () => { log.stop(); await dispose(); });

const entry = (b, form) => b.post(`/agreements/${id}/payments`, form);
const entryCount = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM entry WHERE agreement_id = ?').bind(id).first()).n;
const paymentsHtml = async (b) => (await b.get(`/agreements/${id}/payments`)).text();

describe('payments and units', () => {
  it('either of the two records one, and the page shows who recorded it and when', async () => {
    expect((await entry(p.client, { kind: 'money installment', amount: '560.00', on_date: day })).status).toBe(303);
    expect((await entry(p.provider, { kind: 'unit used', units: '2', on_date: day })).status).toBe(303);
    const html = section(await paymentsHtml(p.provider), 'entries');
    const entered = formatDate(day, env);
    expect(entryRowsOf(html)).toEqual([
      { day: formatDate(day), what: t('kind_money_installment'), figure: 'R$ 560.00', by: 'Vostra' },
      { day: formatDate(day), what: t('kind_unit_used'), figure: t('entry_units', { units: 2 }), by: 'Plimby' },
    ]);
    expect(html).toContain(`<small>${entered}</small>`);
  });

  it('the agreement\'s page no longer lists the lines; it links to them', async () => {
    const html = await (await p.client.get(`/agreements/${id}`)).text();
    expect(html).not.toContain('id="entries"');
    expect(html).toContain(`/agreements/${id}/payments`);
  });

  it('units used or given can\'t exceed the units left', async () => {
    const res = await entry(p.provider, { kind: 'unit given', units: '4', on_date: day });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(escapeHtml(t('error_entry_units_left', { left: 3, units: 4 })));
    expect((await entry(p.provider, { kind: 'unit given', units: '3', on_date: day })).status).toBe(303);
    expect((await entry(p.provider, { kind: 'unit used', units: '1', on_date: day })).status).toBe(400);
    const left = section(await (await p.client.get(`/agreements/${id}`)).text(), 'paid');
expect(figures(left)).toMatchObject({ 'goods.agreed': '5', 'goods.used': '2', 'goods.given': '3', 'goods.sold': '0', 'goods.listed': '0', 'goods.left': '0' });
  });

  it('a payment can\'t be more than what is left of its part', async () => {
    const res = await entry(p.client, { kind: 'money installment', amount: '1,200.00', on_date: day });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(escapeHtml(t('error_entry_money_over', { left: 'R$ 1,120.00' })));
  });

  it('a sale can\'t be recorded by hand, and there is no monthly fee to record', async () => {
    const before = await entryCount();
    for (const kind of ['sale', 'fee']) {
      const res = await entry(p.provider, { kind, units: '1', amount: '1.00', on_date: day });
      expect(res.status).toBe(400);
      expect(await res.text()).toContain(escapeHtml(t('error_entry_kind')));
    }
    expect(await entryCount()).toBe(before);
  });

  it('refuses a payment without an amount, a line without a day, or a day before the signing or after today', async () => {
    expect((await entry(p.client, { kind: 'money installment', amount: '', on_date: day })).status).toBe(400);
    expect((await entry(p.client, { kind: 'money installment', amount: '10.00', on_date: '' })).status).toBe(400);
    const res = await entry(p.client, { kind: 'money installment', amount: '10.00', on_date: '2020-01-01' });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(escapeHtml(t('error_entry_date_before', { date: formatDate(day) })));
    const next = new Date(`${day}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    const future = await entry(p.client, { kind: 'money installment', amount: '10.00', on_date: next.toISOString().slice(0, 10) });
    expect(future.status).toBe(400);
    expect(await future.text()).toContain(escapeHtml(t('error_entry_date_future')));
  });

  it('nothing is recorded before a version is in force', async () => {
    const waiting = await writeAgreement(p.provider, p.clientId);
    const res = await p.provider.post(`/agreements/${waiting}/payments`, { kind: 'money installment', amount: '560.00', on_date: day });
    expect(res.status).toBe(409);
  });

  it('a correction replaces a line and keeps it, crossed out; a removal too', async () => {
    const first = await env.DB.prepare("SELECT id FROM entry WHERE agreement_id = ? AND kind = 'money installment'").bind(id).first();
    const res = await p.provider.post(`/agreements/${id}/payments/${first.id}/correct`, { kind: 'money installment', amount: '600.00', on_date: day });
    expect(res.status).toBe(303);
    let html = section(await paymentsHtml(p.client), 'entries');
    expect(html).toContain('<del>');
    expect(html).toContain(shown(t, 'entry_corrected', { name: 'Plimby', date: formatDate(day, env) }));
    let paid = section(await (await p.client.get(`/agreements/${id}`)).text(), 'paid');
    expect(paid).toContain('R$ 600.00');
    // The corrected line can't be corrected again.
    expect((await p.provider.post(`/agreements/${id}/payments/${first.id}/correct`, { kind: 'money installment', amount: '1.00', on_date: day })).status).toBe(409);
    const fix = await env.DB.prepare('SELECT id FROM entry WHERE corrects_id = ?').bind(first.id).first();
    expect((await p.client.post(`/agreements/${id}/payments/${fix.id}/remove`, {})).status).toBe(303);
    html = section(await paymentsHtml(p.client), 'entries');
    expect(html).toContain(shown(t, 'entry_removed', { name: 'Vostra', date: formatDate(day, env) }));
    paid = section(await (await p.client.get(`/agreements/${id}`)).text(), 'paid');
    expect(figures(paid)).toMatchObject({ 'money.paid': 'R$ 0.00', 'money.agreed': 'R$ 1,680.00', 'money.left': 'R$ 1,680.00' });
    // Nothing was deleted.
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM entry WHERE agreement_id = ? AND (id = ? OR corrects_id IS NOT NULL)').bind(id, first.id).first()).toEqual({ n: 3 });
  });

  it('a payment keeps only its amount, and units keep only their number', async () => {
    const html = await paymentsHtml(p.client);
    expect(html).toMatch(/data-entry="amount"[\s\S]*name="amount"/);
    expect(html).toMatch(/data-entry="units"[\s\S]*name="units"/);
    // Whatever was typed in the other field is not stored.
    expect((await entry(p.client, { kind: 'revenue-share payment', amount: '50.00', units: '3', on_date: day })).status).toBe(303);
    const pay = await env.DB.prepare("SELECT amount, units FROM entry WHERE agreement_id = ? AND kind = 'revenue-share payment'").bind(id).first();
    expect(pay).toEqual({ amount: 5000, units: null });
  });

  it('there is no route that deletes or edits a line in place', async () => {
    const { routes } = await import('../../src/routes/agreements.js');
    expect(routes.filter((r) => /payments/.test(r.path)).map((r) => `${r.method} ${r.path}`)).toEqual([
      'GET /agreements/:id/payments', 'POST /agreements/:id/payments',
      'POST /agreements/:id/payments/:entry/correct', 'POST /agreements/:id/payments/:entry/remove',
    ]);
  });

  it('units sitting in an open listing count against what is left; a closed listing gives them back', async () => {
    const other = await agreementInForce(p, { goods_units: '5' });
    const post = (form) => p.provider.post(`/agreements/${other}/payments`, form);
    const agreement = await env.DB.prepare('SELECT provider_id FROM agreement WHERE id = ?').bind(other).first();
    const { meta } = await env.DB.prepare(
      'INSERT INTO listing (agreement_id, seller_id, description, price, units_listed, units_left) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind(other, agreement.provider_id, 'made-up listing', 4700, 4, 4).run();
    // 5 agreed, 4 in the listing: one can be used, a second can't.
    expect((await post({ kind: 'unit used', units: '1', on_date: day })).status).toBe(303);
    const res = await post({ kind: 'unit used', units: '1', on_date: day });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(escapeHtml(t('error_entry_units_left', { left: 0, units: 1 })));
    await env.DB.prepare("UPDATE listing SET closed_at = '2026-11-26T00:00:00Z' WHERE id = ?").bind(meta.last_row_id).run();
    expect((await post({ kind: 'unit used', units: '1', on_date: day })).status).toBe(303);
  });
});
