// The month's report and the share it comes to, through the pages. Both people's pages
// show the same numbers. Made-up amounts.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, shown } from '../helpers/worker.js';
import { providerAndClient, agreementInForce, section, figures, installmentRows } from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';
import { formatDate, formatMonth, today } from '../../src/pages/format.js';

const r = words('results');
const a = words('agreements');
// A month with a share due, as the figures on its plate, worked out by hand.
const shareFigs = (period, { figure, share, due }) => ({
  [`report.${period}.figure`]: figure, [`report.${period}.baseline`]: 'R$ 11,300.00',
  [`report.${period}.share`]: share, [`report.${period}.due`]: due,
});

// The report has one figure: revenue, or net profit when the agreement counts the share on it.
const sendReport = (b, id, period, figure) => b.post(`/agreements/${id}/reports`, { period, figure });
const reportsOf = async (b, id) => section(await (await b.get(`/agreements/${id}/reports`)).text(), 'reports');
// Reports are for months that are over, from the month of signing on: the made-up
// agreements here are moved back to have been signed in August.
const signedInAugust = (id) => env.DB.prepare("UPDATE agreement SET signed_on = '2026-08-01' WHERE id = ?").bind(id).run();
const inForceSince = async (changes) => { const id = await agreementInForce(p, changes); await signedInAugust(id); return id; };
const paidOf = async (b, id) => section(await (await b.get(`/agreements/${id}`)).text(), 'paid');

let env, dispose, log, p;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  p = await providerAndClient(env, log);
});
afterAll(async () => { log.stop(); await dispose(); });

describe('monthly reports and the share', () => {
  let id;
  beforeAll(async () => { id = await inForceSince(); });

  it('a month above the baseline shows the share and the day it is due', async () => {
    expect((await sendReport(p.client, id, '2026-10', '13,300.00')).status).toBe(303);
    const html = await reportsOf(p.provider, id);
    // (13,300.00 - 11,300.00) x 20% = 400.00, due on the 15th of November.
    expect(figures(html)).toMatchObject(shareFigs('2026-10', { figure: 'R$ 13,300.00', share: 'R$ 400.00', due: '15 Nov 2026' }));
    expect(html).toContain(shown(r, 'report_sent_by', { name: 'Vostra', date: formatDate(today(env), env) }));
  });

  it('only the person the agreement names sends it; the other reads it', async () => {
    const res = await sendReport(p.provider, id, '2026-09', '11,300.00');
    expect(res.status).toBe(403);
    const page = await (await p.provider.get(`/agreements/${id}/reports`)).text();
    expect(page).toContain(shown(r, 'report_not_yours', { name: 'Vostra' }));
    expect(page).not.toContain('name="revenue"');
  });

  it('a month at or below the baseline shows that nothing is due', async () => {
    await sendReport(p.client, id, '2026-09', '11,300.00');
    const html = await reportsOf(p.client, id);
    expect(html).toContain(escapeHtml(r('report_nothing_due_baseline', {
      counted_on: 'revenue', figure: 'R$ 11,300.00', baseline: 'R$ 11,300.00',
    })));
  });

  it('sending the same month again uses the new figures and keeps the earlier ones, crossed out', async () => {
    await sendReport(p.client, id, '2026-10', '12,300.00');
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM report WHERE agreement_id = ? AND period = '2026-10'").bind(id).first()).n;
    expect(n).toBe(1);
    const html = await reportsOf(p.provider, id);
    expect(figures(html)).toMatchObject(shareFigs('2026-10', { figure: 'R$ 12,300.00', share: 'R$ 200.00', due: '15 Nov 2026' }));
    expect(html).toContain('<del>');
    expect(html).toContain(shown(r, 'report_earlier', {
      counted_on: 'revenue', figure: 'R$ 13,300.00',
      name: 'Vostra', date: formatDate(today(env), env),
    }));
  });

  it('when the provider keeps the books, only the provider sends it', async () => {
    const id2 = await inForceSince({ report_by: 'the provider' });
    expect((await sendReport(p.client, id2, '2026-10', '13,300.00')).status).toBe(403);
    expect((await sendReport(p.provider, id2, '2026-10', '13,300.00')).status).toBe(303);
  });

  it('both people\'s pages show the same numbers', async () => {
    await p.client.post(`/agreements/${id}/payments`, { kind: 'money installment', amount: '560.00', on_date: '2026-11-05' });
    expect(await reportsOf(p.client, id)).toBe(await reportsOf(p.provider, id));
    expect(await paidOf(p.client, id)).toBe(await paidOf(p.provider, id));
  });

  it('refuses a month not over yet, a month before the signing, an unreadable amount, and a report without a revenue share', async () => {
    expect((await sendReport(p.client, id, '2999-01', '13,300.00')).status).toBe(400);
    const thisMonth = await sendReport(p.client, id, today(env).slice(0, 7), '13,300.00');
    expect(thisMonth.status).toBe(400);
    expect(await thisMonth.text()).toContain(escapeHtml(r('error_month_future')));
    const before = await sendReport(p.client, id, '2026-07', '13,300.00');
    expect(before.status).toBe(400);
    expect(await before.text()).toContain(escapeHtml(r('error_month_before', { month: formatMonth('2026-08') })));
    expect((await sendReport(p.client, id, '2026-09', 'lots')).status).toBe(400);
    const noShare = await inForceSince({
      pays_share: '', share_percent: '', baseline: '', share_pay_day: '', report_by: '', report_day: '',
      not_in_money_total: '6,721.00', goods_units: '143',
    });
    const res = await sendReport(p.client, noShare, '2026-10', '13,300.00');
    expect(res.status).toBe(409);
    expect(await res.text()).toContain(escapeHtml(r('report_needs_share')));
  });

  it('the report has one figure: revenue here, and nothing else is stored', async () => {
    const row = await env.DB.prepare("SELECT revenue, costs, taxes, net_profit FROM report WHERE agreement_id = ? AND period = '2026-09'").bind(id).first();
    expect(row).toEqual({ revenue: 1130000, costs: null, taxes: null, net_profit: null });
    const page = await (await p.client.get(`/agreements/${id}/reports`)).text();
    expect(page).toContain('name="figure"');
    expect(page).not.toContain('name="costs"');
  });

  it('on an agreement counted on net profit, the figure is net profit and can be below zero', async () => {
    const netId = await inForceSince({ share_counted_on: 'net profit' });
    expect((await sendReport(p.client, netId, '2026-08', '-800.00')).status).toBe(303);
    const row = await env.DB.prepare("SELECT revenue, net_profit FROM report WHERE agreement_id = ? AND period = '2026-08'").bind(netId).first();
    expect(row).toEqual({ revenue: null, net_profit: -80000 });
    expect(await (await p.client.get(`/agreements/${netId}/reports`)).text()).toContain(escapeHtml(r('report_loss_help')));
  });
});

describe('across months', () => {
  it('the revenue share\'s total is respected', async () => {
    // 2,150.00 less 1,680.00 in money leaves 470.00, all in revenue share.
    const id = await inForceSince({ price: '2,150.00', not_in_money_total: '470.00', pays_goods: '', goods_unit: '', goods_units: '', goods_unit_price: '' });
    await sendReport(p.client, id, '2026-08', '13,300.00');
    await sendReport(p.client, id, '2026-09', '13,300.00');
    await sendReport(p.client, id, '2026-10', '13,300.00');
    const html = await reportsOf(p.provider, id);
    // 400.00, then the 70.00 left of the cap, then nothing.
    expect(figures(html)).toMatchObject({
      ...shareFigs('2026-08', { figure: 'R$ 13,300.00', share: 'R$ 400.00', due: '15 Sep 2026' }),
      ...shareFigs('2026-09', { figure: 'R$ 13,300.00', share: 'R$ 70.00', due: '15 Oct 2026' }),
    });
    expect(figures(html)['report.2026-10.share']).toBeUndefined();
    expect(html).toContain(escapeHtml(r('report_nothing_due_done', {
      counted_on: 'revenue', figure: 'R$ 13,300.00', baseline: 'R$ 11,300.00',
    })));
  });

  it('a set number of months, in an agreement signed before that ended, is respected', async () => {
    const id = await inForceSince();
    await env.DB.prepare('UPDATE agreement_version SET share_cap = NULL, share_months = 1 WHERE agreement_id = ?').bind(id).run();
    await sendReport(p.client, id, '2026-09', '13,300.00');
    await sendReport(p.client, id, '2026-10', '13,300.00');
    const html = await reportsOf(p.provider, id);
    expect(Object.keys(figures(html)).filter((k) => k.endsWith('.share'))).toHaveLength(1);
    expect(figures(await paidOf(p.client, id))).toMatchObject({ 'share.paid': 'R$ 0.00', 'share.months': '1 of 1', 'share.left': '0' });
  });

  it('net profit as the basis', async () => {
    const id = await inForceSince({ share_counted_on: 'net profit' });
    await sendReport(p.client, id, '2026-10', '12,400.00');
    // (12,400.00 - 11,300.00) x 20% = 220.00.
    const html = await reportsOf(p.client, id);
    expect(figures(html)).toMatchObject(shareFigs('2026-10', { figure: 'R$ 12,400.00', share: 'R$ 220.00', due: '15 Nov 2026' }));
    expect(html).toContain('<dt>Net profit</dt>');
  });
});

describe('the paid-and-owed block, against figures worked out by hand', () => {
  it('money, share and goods', async () => {
    const id = await inForceSince();
    const enter = (b, form) => b.post(`/agreements/${id}/payments`, form);
    await enter(p.client, { kind: 'money installment', amount: '560.00', on_date: '2026-11-05' });
    await enter(p.client, { kind: 'money installment', amount: '300.00', on_date: '2026-11-06' });
    await enter(p.client, { kind: 'revenue-share payment', amount: '470.00', on_date: '2026-11-15' });
    await enter(p.provider, { kind: 'unit used', units: '3', on_date: '2026-11-01' });
    await enter(p.provider, { kind: 'unit given', units: '2', on_date: '2026-11-02' });
    const html = await paidOf(p.provider, id);
    const f = figures(html);
    expect(f).toMatchObject({ 'money.paid': 'R$ 860.00', 'money.agreed': 'R$ 1,680.00', 'money.left': 'R$ 820.00' });
    expect(installmentRows(html)).toEqual(expect.arrayContaining([
      { due: '5 Dec 2026', amount: 'R$ 560.00', status: a('installment_covered') },
      { due: '5 Jan 2027', amount: 'R$ 560.00', status: a('installment_open') },
    ]));
    expect(f).toMatchObject({ 'share.paid': 'R$ 470.00', 'share.agreed': 'R$ 5,200.00', 'share.left': 'R$ 4,730.00' });
    expect(f).toMatchObject({ 'goods.agreed': '66', 'goods.used': '3', 'goods.given': '2', 'goods.sold': '0', 'goods.listed': '0', 'goods.left': '61' });
    expect(f['fees.paid']).toBeUndefined();
    expect(await paidOf(p.client, id)).toBe(html);
  });
});
