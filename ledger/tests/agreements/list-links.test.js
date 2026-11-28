// The list "Your agreements": each agreement is a row that opens it, and its own pages
// (payments and units, monthly reports, listings) are the tabs inside it (Marcelo's
// design, 27/11). The row shows what waits there: money installments whose date has
// come, and, for whoever sends the report, the finished months with no report yet.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, shown } from '../helpers/worker.js';
import { providerAndClient, agreementInForce, writeAgreement, sign } from '../helpers/agreements.js';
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
  it('opens each agreement from its row, with its pages as tabs inside, to both people, with nothing waiting at first', async () => {
    for (const b of [p.provider, p.client]) {
      const html = await listOf(b);
      expect(html).toMatch(new RegExp(`<li data-agreement="${id}"[^>]*>[^]*?href="/agreements/${id}"`));
      const inside = await (await b.get(`/agreements/${id}`)).text();
      for (const page of ['payments', 'reports', 'listings']) expect(inside).toContain(`class="k tab" href="/agreements/${id}/${page}"`);
      expect(html).not.toContain('data-waits=');
      expect(html).not.toContain(shown(t, 'list_payments_due_one', { count: 1 }));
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
    for (const b of [p.provider, p.client]) expect(await listOf(b)).toContain(shown(t, 'list_payments_due_one', { count: 1 }));
    await p.client.post(`/agreements/${id}/payments`, { kind: 'money installment', amount: '560.00', on_date: day });
    expect(await listOf(p.client)).not.toContain(shown(t, 'list_payments_due_one', { count: 1 }));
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
    expect(await listOf(p.client)).toContain(shown(t, count === 1 ? 'list_reports_to_send_one' : 'list_reports_to_send', { count }));
    expect(await listOf(p.provider)).not.toContain('to send');
    // Sending one month's report takes one off.
    const res = await p.client.post(`/agreements/${id}/reports`, { period: '2026-08', figure: '12,000.00' });
    expect(res.status).toBe(303);
    if (count > 1) expect(await listOf(p.client)).toContain(shown(t, count - 1 === 1 ? 'list_reports_to_send_one' : 'list_reports_to_send', { count: count - 1 }));
    else expect(await listOf(p.client)).not.toContain('to send');
  });

  it('tags a version waiting for the signature of the person looking, and only theirs', async () => {
    const fresh = await writeAgreement(p.provider, p.clientId);
    const row = (html) => html.match(new RegExp(`<li data-agreement="${fresh}"[^>]*>[^]*?</li>`))[0];
    // The provider signs first; the client waits for that.
    expect(row(await listOf(p.provider))).toContain('data-waits="sign"');
    expect(row(await listOf(p.client))).not.toContain('data-waits="sign"');
    await sign(p.provider, fresh);
    expect(row(await listOf(p.provider))).not.toContain('data-waits="sign"');
    expect(row(await listOf(p.client))).toContain('data-waits="sign"');
  });
});
