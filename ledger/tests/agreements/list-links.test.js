// The list "Your agreements": each agreement in force shows its own pages one click
// away (payments and units, monthly reports, listings), with what waits there: money
// installments whose date has come, and, for whoever sends the report, the finished
// months with no report yet.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, shown } from '../helpers/worker.js';
import { providerAndClient, agreementInForce } from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { today } from '../../src/pages/format.js';

const t = words('agreements');
let env, dispose, log, p, id;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  p = await providerAndClient(env, log);
  id = await agreementInForce(p);
});
afterAll(async () => { log.stop(); await dispose(); });

const listOf = async (b) => (await b.get('/agreements')).text();

describe('your agreements', () => {
  it('shows each agreement\'s pages one click away, to both people, with nothing waiting at first', async () => {
    for (const b of [p.provider, p.client]) {
      const html = await listOf(b);
      for (const page of ['payments', 'reports', 'listings']) expect(html).toContain(`href="/agreements/${id}/${page}"`);
      expect(html).not.toContain(shown(t, 'list_payments_due', { count: 1 }));
      expect(html).not.toContain('to send');
    }
  });

  it('says how many installments have come due and are not covered, until a payment covers them', async () => {
    const day = today(env);
    // The first installment's date becomes today.
    const v = await env.DB.prepare('SELECT id, money_installments FROM agreement_version WHERE agreement_id = ?').bind(id).first();
    const installments = JSON.parse(v.money_installments);
    installments[0].due = day;
    await env.DB.prepare('UPDATE agreement_version SET money_installments = ? WHERE id = ?').bind(JSON.stringify(installments), v.id).run();
    for (const b of [p.provider, p.client]) expect(await listOf(b)).toContain(shown(t, 'list_payments_due', { count: 1 }));
    await p.client.post(`/agreements/${id}/payments`, { kind: 'money installment', amount: '560.00', on_date: day });
    expect(await listOf(p.client)).not.toContain(shown(t, 'list_payments_due', { count: 1 }));
  });

  it('tells only the person who sends the report how many finished months have none', async () => {
    // Signed on 10 August 2026, before the first-full-month rule: August counts.
    await env.DB.prepare("UPDATE agreement SET signed_on = '2026-08-10' WHERE id = ?").bind(id).run();
    const [y, m] = today(env).slice(0, 7).split('-').map(Number);
    let last = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
    if (last > '2027-07') last = '2027-07'; // the agreement's end date in the helper
    let count = 0;
    for (let yy = 2026, mm = 8; `${yy}-${String(mm).padStart(2, '0')}` <= last; mm += 1) { if (mm > 12) { mm = 1; yy += 1; } count += 1; }
    expect(count).toBeGreaterThan(0);
    // The helper's agreement names the client as the one who reports.
    expect(await listOf(p.client)).toContain(shown(t, 'list_reports_to_send', { count }));
    expect(await listOf(p.provider)).not.toContain('to send');
    // Sending one month's report takes one off.
    const res = await p.client.post(`/agreements/${id}/reports`, { period: '2026-08', figure: '12,000.00' });
    expect(res.status).toBe(303);
    if (count > 1) expect(await listOf(p.client)).toContain(shown(t, 'list_reports_to_send', { count: count - 1 }));
    else expect(await listOf(p.client)).not.toContain('to send');
  });
});
