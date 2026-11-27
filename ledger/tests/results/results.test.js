// The month's report and the share it comes to, through the pages. Both people's pages
// show the same numbers. Made-up amounts.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, shown } from '../helpers/worker.js';
import { providerAndClient, agreementInForce, section } from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-label.js';
import { formatDate, formatMonth, today } from '../../src/pages/format.js';

const r = words('results');
const a = words('agreements');
// The share line for a month with a share due, worked out by hand.
const shareLine = (vars) => shown(r, 'report_share', {
  counted_on: 'revenue', baseline: 'R$ 11,300.00', percent: 20, ...vars,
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
    expect(html).toContain(shareLine({ figure: 'R$ 13,300.00', share: 'R$ 400.00', due: '15 Nov 2026' }));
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
    expect(html).toContain(shareLine({ figure: 'R$ 12,300.00', share: 'R$ 200.00', due: '15 Nov 2026' }));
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
    expect(html).toContain(shareLine({ figure: 'R$ 13,300.00', share: 'R$ 400.00', due: '15 Sep 2026' }));
    expect(html).toContain(shareLine({ figure: 'R$ 13,300.00', share: 'R$ 70.00', due: '15 Oct 2026' }));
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
    expect(html.match(/comes to R\$/g)).toHaveLength(1);
    expect(await paidOf(p.client, id)).toContain(shown(a, 'paid_share_months', { paid: 'R$ 0.00', counted: 1, months: 1, left: 0 }));
  });

  it('net profit as the basis', async () => {
    const id = await inForceSince({ share_counted_on: 'net profit' });
    await sendReport(p.client, id, '2026-10', '12,400.00');
    // (12,400.00 - 11,300.00) x 20% = 220.00.
    expect(await reportsOf(p.client, id)).toContain(shareLine({
      counted_on: 'net profit', figure: 'R$ 12,400.00', share: 'R$ 220.00', due: '15 Nov 2026',
    }));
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
    expect(html).toContain(shown(a, 'paid_money', { paid: 'R$ 860.00', part: 'R$ 1,680.00', left: 'R$ 820.00' }));
    expect(html).toContain(shown(a, 'paid_installment', { amount: 'R$ 560.00', date: '5 Dec 2026', status: a('installment_covered') }));
    expect(html).toContain(shown(a, 'paid_installment', { amount: 'R$ 560.00', date: '5 Jan 2027', status: a('installment_open') }));
    expect(html).toContain(shown(a, 'paid_share_cap', { paid: 'R$ 470.00', left: 'R$ 4,730.00', cap: 'R$ 5,200.00' }));
    expect(html).toContain(shown(a, 'paid_goods', {
      unit: 'a jar of moonberry jam', agreed: 66, used: 3, given: 2, sold: 0, listed: 0, left: 61,
    }));
    expect(html).not.toContain(escapeHtml(a('paid_fees', { paid: 'R$ 0.00' })));
    expect(await paidOf(p.client, id)).toBe(html);
  });
});
