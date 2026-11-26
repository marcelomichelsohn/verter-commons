// Entries: who entered each one is shown, units never go below zero, a 'sale' can't be
// entered by hand, and nothing is entered before a version is in force.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, shown } from '../helpers/worker.js';
import { providerAndClient, agreementInForce, writeAgreement, section } from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-label.js';
import { formatDate, today } from '../../src/pages/format.js';

const t = words('agreements');

let env, dispose, log, p, id;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  p = await providerAndClient(env, log);
  id = await agreementInForce(p, { goods_units: '5' });
});
afterAll(async () => { log.stop(); await dispose(); });

const entry = (b, form) => b.post(`/agreements/${id}/entries`, form);
const entryCount = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM entry WHERE agreement_id = ?').bind(id).first()).n;

describe('entries', () => {
  it('either of the two adds one, and the page shows who entered it and when', async () => {
    expect((await entry(p.client, { kind: 'money installment', amount: '560.00', on_date: '2026-11-05' })).status).toBe(303);
    expect((await entry(p.provider, { kind: 'unit used', units: '2', on_date: '2026-11-09' })).status).toBe(303);
    const html = section(await (await p.provider.get(`/agreements/${id}`)).text(), 'entries');
    const entered = formatDate(today(env), env);
    expect(html).toContain(shown(t, 'entry_line_amount', {
      date: '5 Nov 2026', kind: t('kind_money_installment'), amount: 'R$ 560.00', name: 'Vostra', entered,
    }));
    expect(html).toContain(shown(t, 'entry_line_units', {
      date: '9 Nov 2026', kind: t('kind_unit_used'), units: 2, name: 'Plimby', entered,
    }));
  });

  it('units used or given can\'t exceed the units left', async () => {
    const res = await entry(p.provider, { kind: 'unit given', units: '4', on_date: '2026-11-10' });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(escapeHtml(t('error_entry_units_left', { left: 3, units: 4 })));
    expect((await entry(p.provider, { kind: 'unit given', units: '3', on_date: '2026-11-10' })).status).toBe(303);
    expect((await entry(p.provider, { kind: 'unit used', units: '1', on_date: '2026-11-11' })).status).toBe(400);
    const left = section(await (await p.client.get(`/agreements/${id}`)).text(), 'paid');
    expect(left).toContain(shown(t, 'paid_goods', {
      unit: 'a jar of moonberry jam', agreed: 5, used: 2, given: 3, sold: 0, left: 0,
    }));
  });

  it('a sale can\'t be entered by hand', async () => {
    const before = await entryCount();
    const res = await entry(p.provider, { kind: 'sale', units: '1', on_date: '2026-11-12' });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(escapeHtml(t('error_entry_kind')));
    expect(await entryCount()).toBe(before);
  });

  it('refuses a payment without an amount and an entry without a day', async () => {
    expect((await entry(p.client, { kind: 'fee', amount: '', on_date: '2026-11-05' })).status).toBe(400);
    expect((await entry(p.client, { kind: 'fee', amount: '69.00', on_date: '' })).status).toBe(400);
  });

  it('an entry can be dated today on the ledger\'s clock, never after', async () => {
    const day = today(env);
    const next = new Date(`${day}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    const tomorrow = next.toISOString().slice(0, 10);
    const before = await entryCount();
    const res = await entry(p.client, { kind: 'fee', amount: '69.00', on_date: tomorrow });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(escapeHtml(t('error_entry_date_future')));
    expect(await entryCount()).toBe(before);
    expect((await entry(p.client, { kind: 'fee', amount: '69.00', on_date: day })).status).toBe(303);
    expect(await entryCount()).toBe(before + 1);
  });

  it('nothing is entered before a version is in force', async () => {
    const waiting = await writeAgreement(p.provider, p.clientId);
    const res = await p.provider.post(`/agreements/${waiting}/entries`, { kind: 'money installment', amount: '560.00', on_date: '2026-11-05' });
    expect(res.status).toBe(409);
  });

  it('entries have no way to be changed or deleted', async () => {
    const { routes } = await import('../../src/routes/agreements.js');
    expect(routes.filter((r) => /entr/.test(r.path)).map((r) => r.method)).toEqual(['POST']);
  });
});
