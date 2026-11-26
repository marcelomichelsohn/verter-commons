// The month's report and the share it comes to, through the pages. Both people's pages
// show the same numbers. Made-up amounts.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog } from '../helpers/worker.js';
import { providerAndClient, agreementInForce, section } from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-label.js';
import { formatDate, today } from '../../src/pages/format.js';

const r = words('results');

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
    expect(html).toContain('20% of what is above it comes to R$ 400.00, due by 15 Nov 2026.');
    expect(html).toContain(`Sent by Vostra on ${formatDate(today())}.`);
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
    expect(html).toContain('comes to R$ 200.00, due by 15 Nov 2026.');
    expect(html).toContain('Sent by Plimby on');
    expect(html).not.toContain('Sent by Vostra');
  });

  it('both people\'s pages show the same numbers', async () => {
    await p.client.post(`/agreements/${id}/entries`, { kind: 'money installment', amount: '560.00', on_date: '2026-12-05' });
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
    expect(html).toContain('comes to R$ 400.00, due by 15 Sep 2026.');
    expect(html).toContain('comes to R$ 70.00, due by 15 Oct 2026.');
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
    expect(await paidOf(p.client, id)).toContain('1 of 1 months above the baseline counted, 0 left.');
  });

  it('net profit as the basis', async () => {
    const id = await agreementInForce(p, { share_counted_on: 'net profit' });
    await sendReport(p.client, id, '2026-10', '99,000.00', '12,400.00');
    // (12,400.00 - 11,300.00) x 20% = 220.00.
    expect(await reportsOf(p.client, id)).toContain('worked out on the net profit of R$ 12,400.00, above the baseline of R$ 11,300.00: 20% of what is above it comes to R$ 220.00');
  });
});

describe('the paid-and-owed block, against figures worked out by hand', () => {
  it('money, share, goods and fees', async () => {
    const id = await agreementInForce(p);
    const enter = (b, form) => b.post(`/agreements/${id}/entries`, form);
    await enter(p.client, { kind: 'money installment', amount: '560.00', on_date: '2026-12-05' });
    await enter(p.client, { kind: 'money installment', amount: '300.00', on_date: '2027-01-06' });
    await enter(p.client, { kind: 'revenue-share payment', amount: '470.00', on_date: '2026-11-15' });
    await enter(p.provider, { kind: 'unit used', units: '3', on_date: '2026-12-01' });
    await enter(p.provider, { kind: 'unit given', units: '2', on_date: '2026-12-02' });
    await enter(p.client, { kind: 'fee', amount: '69.00', on_date: '2026-12-31' });
    const html = await paidOf(p.provider, id);
    expect(html).toContain('The part paid in money: R$ 860.00 paid of R$ 1,680.00, R$ 820.00 left.');
    expect(html).toContain('R$ 560.00, due on 5 Dec 2026: covered by the entries');
    expect(html).toContain('R$ 560.00, due on 5 Jan 2027: not covered yet');
    expect(html).toContain('The revenue share: R$ 470.00 paid, R$ 4,730.00 left of R$ 5,200.00.');
    expect(html).toContain('a jar of moonberry jam: 66 units agreed. 3 used by the provider, 2 given away, 0 sold, 61 left.');
    expect(html).toContain('Monthly fees entered: R$ 69.00.');
    expect(await paidOf(p.client, id)).toBe(html);
  });
});
