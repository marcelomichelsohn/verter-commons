// The month's report and the share it comes to, through the pages. Both people's pages
// show the same numbers. Made-up amounts.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, shown } from '../helpers/worker.js';
import { providerAndClient, agreementInForce, section } from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-label.js';
import { formatDate, today } from '../../src/pages/format.js';

const r = words('results');
const a = words('agreements');
// The share line for a month with a share due, worked out by hand.
const shareLine = (vars) => shown(r, 'report_share', {
  counted_on: 'revenue', baseline: 'R$ 11,300.00', percent: 20, ...vars,
});

const sendReport = (b, id, period, revenue, netProfit = '1,000.00') => b.post(`/agreements/${id}/reports`, {
  period, revenue, costs: '2,000.00', taxes: '500.00', net_profit: netProfit,
});
const reportsOf = async (b, id) => section(await (await b.get(`/agreements/${id}`)).text(), 'reports');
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
  beforeAll(async () => { id = await agreementInForce(p); });

  it('a month above the baseline shows the share and the day it is due', async () => {
    expect((await sendReport(p.client, id, '2026-10', '13,300.00')).status).toBe(303);
    const html = await reportsOf(p.provider, id);
    // (13,300.00 - 11,300.00) x 20% = 400.00, due on the 15th of November.
    expect(html).toContain(shareLine({ figure: 'R$ 13,300.00', share: 'R$ 400.00', due: '15 Nov 2026' }));
    expect(html).toContain(shown(r, 'report_sent_by', { name: 'Vostra', date: formatDate(today(env), env) }));
  });

  it('a month at or below the baseline shows that nothing is due', async () => {
    await sendReport(p.provider, id, '2026-09', '11,300.00');
    const html = await reportsOf(p.client, id);
    expect(html).toContain(escapeHtml(r('report_nothing_due_baseline', {
      counted_on: 'revenue', figure: 'R$ 11,300.00', baseline: 'R$ 11,300.00',
    })));
  });

  it('sending the same month again replaces it, and says who sent the one in place', async () => {
    await sendReport(p.provider, id, '2026-10', '12,300.00');
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM report WHERE agreement_id = ? AND period = '2026-10'").bind(id).first()).n;
    expect(n).toBe(1);
    const html = await reportsOf(p.client, id);
    expect(html).toContain(shareLine({ figure: 'R$ 12,300.00', share: 'R$ 200.00', due: '15 Nov 2026' }));
    const date = formatDate(today(env), env);
    expect(html).toContain(shown(r, 'report_sent_by', { name: 'Plimby', date }));
    expect(html).not.toContain(shown(r, 'report_sent_by', { name: 'Vostra', date }));
  });

  it('both people\'s pages show the same numbers', async () => {
    await p.client.post(`/agreements/${id}/entries`, { kind: 'money installment', amount: '560.00', on_date: '2026-11-05' });
    expect(await reportsOf(p.client, id)).toBe(await reportsOf(p.provider, id));
    expect(await paidOf(p.client, id)).toBe(await paidOf(p.provider, id));
  });

  it('refuses a month not started yet, an unreadable amount, and a report without a revenue share', async () => {
    expect((await sendReport(p.client, id, '2999-01', '13,300.00')).status).toBe(400);
    expect((await sendReport(p.client, id, '2026-07', 'lots')).status).toBe(400);
    const noShare = await agreementInForce(p, {
      share_percent: '', baseline: '', share_cap: '', share_months: '', share_pay_day: '',
    });
    const res = await sendReport(p.client, noShare, '2026-10', '13,300.00');
    expect(res.status).toBe(409);
    expect(await res.text()).toContain(escapeHtml(r('report_needs_share')));
  });

  it('net profit can be below zero', async () => {
    expect((await sendReport(p.client, id, '2026-08', '9,000.00', '-800.00')).status).toBe(303);
    const row = await env.DB.prepare("SELECT net_profit FROM report WHERE agreement_id = ? AND period = '2026-08'").bind(id).first();
    expect(row.net_profit).toBe(-80000);
  });
});

describe('across months', () => {
  it('the cap is respected', async () => {
    const id = await agreementInForce(p, { share_cap: '470.00' });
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

  it('a set number of months is respected', async () => {
    const id = await agreementInForce(p, { share_cap: '', share_months: '1' });
    await sendReport(p.client, id, '2026-09', '13,300.00');
    await sendReport(p.client, id, '2026-10', '13,300.00');
    const html = await reportsOf(p.provider, id);
    expect(html.match(/comes to R\$/g)).toHaveLength(1);
    expect(await paidOf(p.client, id)).toContain(shown(a, 'paid_share_months', { paid: 'R$ 0.00', counted: 1, months: 1, left: 0 }));
  });

  it('net profit as the basis', async () => {
    const id = await agreementInForce(p, { share_counted_on: 'net profit' });
    await sendReport(p.client, id, '2026-10', '99,000.00', '12,400.00');
    // (12,400.00 - 11,300.00) x 20% = 220.00.
    expect(await reportsOf(p.client, id)).toContain(shareLine({
      counted_on: 'net profit', figure: 'R$ 12,400.00', share: 'R$ 220.00', due: '15 Nov 2026',
    }));
  });
});

describe('the paid-and-owed block, against figures worked out by hand', () => {
  it('money, share, goods and fees', async () => {
    const id = await agreementInForce(p);
    const enter = (b, form) => b.post(`/agreements/${id}/entries`, form);
    await enter(p.client, { kind: 'money installment', amount: '560.00', on_date: '2026-11-05' });
    await enter(p.client, { kind: 'money installment', amount: '300.00', on_date: '2026-11-06' });
    await enter(p.client, { kind: 'revenue-share payment', amount: '470.00', on_date: '2026-11-15' });
    await enter(p.provider, { kind: 'unit used', units: '3', on_date: '2026-11-01' });
    await enter(p.provider, { kind: 'unit given', units: '2', on_date: '2026-11-02' });
    await enter(p.client, { kind: 'fee', amount: '69.00', on_date: '2026-11-03' });
    const html = await paidOf(p.provider, id);
    expect(html).toContain(shown(a, 'paid_money', { paid: 'R$ 860.00', part: 'R$ 1,680.00', left: 'R$ 820.00' }));
    expect(html).toContain(shown(a, 'paid_installment', { amount: 'R$ 560.00', date: '5 Dec 2026', status: a('installment_covered') }));
    expect(html).toContain(shown(a, 'paid_installment', { amount: 'R$ 560.00', date: '5 Jan 2027', status: a('installment_open') }));
    expect(html).toContain(shown(a, 'paid_share_cap', { paid: 'R$ 470.00', left: 'R$ 4,730.00', cap: 'R$ 5,200.00' }));
    expect(html).toContain(shown(a, 'paid_goods', {
      unit: 'a jar of moonberry jam', agreed: 66, used: 3, given: 2, sold: 0, left: 61,
    }));
    expect(html).toContain(shown(a, 'paid_fees', { paid: 'R$ 69.00' }));
    expect(await paidOf(p.client, id)).toBe(html);
  });
});
