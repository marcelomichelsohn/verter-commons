// What the agreement form refuses (the hard lines and the rules file), and what it
// accepts, each through the Worker.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog } from '../helpers/worker.js';
import { providerAndClient, termsForm, idFrom } from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-label.js';

const t = words('agreements');
const NO_INSTALLMENTS = Object.fromEntries([0, 1, 2].flatMap((i) => [
  [`money_installments_amount_${i}`, ''], [`money_installments_due_${i}`, ''],
]));
const NO_SHARE = {
  share_percent: '', baseline: '', share_cap: '', share_months: '', share_pay_day: '',
};
const NO_GOODS = { goods_unit: '', goods_units: '', goods_unit_price: '' };

let env, dispose, log, p;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  p = await providerAndClient(env, log);
});
afterAll(async () => { log.stop(); await dispose(); });

const write = (changes) => p.provider.post('/agreements', { client_id: String(p.clientId), ...termsForm(changes) });
const lastVersion = () => env.DB.prepare('SELECT * FROM agreement_version ORDER BY id DESC LIMIT 1').first();

async function refused(changes, key, vars) {
  const before = (await env.DB.prepare('SELECT COUNT(*) AS n FROM agreement').first()).n;
  const res = await write(changes);
  expect(res.status).toBe(400);
  expect(await res.text()).toContain(escapeHtml(t(key, vars)));
  expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM agreement').first()).n).toBe(before);
}

describe('the agreement form', () => {
  it('accepts the complete form, with money typed as 1,500.00 or 1500, stored as cents', async () => {
    const res = await write({ price: '8400', money_part: '1,680.00' });
    expect(res.status).toBe(303);
    expect(idFrom(res)).toBeGreaterThan(0);
    const v = await lastVersion();
    expect(v.price).toBe(840000);
    expect(v.money_part).toBe(168000);
    expect(JSON.parse(v.money_installments)).toEqual([
      { amount: 56000, due: '2026-12-05' }, { amount: 56000, due: '2027-01-05' }, { amount: 56000, due: '2027-02-05' },
    ]);
    expect(v.share_counted_on).toBe('revenue');
  });

  it('refuses a missing client, or someone who is not this provider\'s client', async () => {
    await refused({ client_id: '' }, 'error_client');
    const res = await p.provider.post('/agreements', { client_id: String(p.providerId), ...termsForm() });
    expect(res.status).toBe(400);
  });

  it('refuses a line the file does not mark optional', async () => {
    await refused({ client_id: String(p.clientId), end_date: '' }, 'error_required', { label: 'The end date' });
  });

  it('applies the default money part, 20% of the price, when it is left empty', async () => {
    const res = await write({ client_id: String(p.clientId), money_part: '' });
    expect(res.status).toBe(303);
    expect((await lastVersion()).money_part).toBe(168000);
  });

  it('some part of the price is always money, and never more than the price', async () => {
    const c = { client_id: String(p.clientId) };
    await refused({ ...c, money_part: '0', ...NO_INSTALLMENTS, money_installments_amount_0: '1', money_installments_due_0: '2026-12-05' }, 'error_money_part_zero');
    await refused({ ...c, money_part: '9,000.00', ...NO_INSTALLMENTS, money_installments_amount_0: '9,000.00', money_installments_due_0: '2026-12-05' }, 'error_money_part_over_price');
  });

  it('the installments add up to the money part, and each has a date', async () => {
    const c = { client_id: String(p.clientId) };
    await refused({ ...c, money_installments_amount_2: '500.00' }, 'error_installments_sum', { sum: '1,620.00', part: '1,680.00' });
    await refused({ ...c, money_installments_due_2: '' }, 'error_installment_line');
    await refused({ ...c, ...NO_INSTALLMENTS }, 'error_installments_missing');
    // All at once is one line.
    const res = await write({ ...c, ...NO_INSTALLMENTS, money_installments_amount_0: '1680', money_installments_due_0: '2026-12-05' });
    expect(res.status).toBe(303);
  });

  it('a revenue share needs all of its lines', async () => {
    const c = { client_id: String(p.clientId) };
    await refused({ ...c, baseline: '' }, 'error_share_missing', { missing: 'The baseline' });
    await refused({ ...c, share_pay_day: '', report_day: '' }, 'error_share_missing', {
      missing: "The day the month's share is paid, The day the client sends the financial report",
    });
    await refused({ ...c, share_cap: '' }, 'error_share_cap_or_months');
    await refused({ ...c, share_months: '12' }, 'error_share_both');
    const res = await write({ ...c, share_cap: '', share_months: '12', share_counted_on: 'net profit' });
    expect(res.status).toBe(303);
    const v = await lastVersion();
    expect([v.share_cap, v.share_months, v.share_counted_on]).toEqual([null, 12, 'net profit']);
  });

  it('the schema also refuses a share with both an amount and a number of months', async () => {
    const id = (await env.DB.prepare('SELECT id FROM agreement LIMIT 1').first()).id;
    await expect(env.DB.prepare(
      'INSERT INTO agreement_version (agreement_id, version, written_by, diff, share_cap, share_months) VALUES (?, 9, ?, ?, 1, 1)',
    ).bind(id, p.providerId, '{}').run()).rejects.toThrow(/CHECK/);
  });

  it('goods or services need the unit, how many and the unit price together', async () => {
    const c = { client_id: String(p.clientId) };
    await refused({ ...c, goods_units: '' }, 'error_goods_together', { missing: 'Goods or services: how many units' });
    await refused({ ...c, goods_unit_price: '0' }, 'error_unit_price_zero');
    await refused({ ...c, goods_units: 'many' }, 'error_number', { label: 'Goods or services: how many units' });
  });

  it('an agreement may have a revenue share, goods, both or neither', async () => {
    const c = { client_id: String(p.clientId) };
    for (const changes of [{ ...NO_GOODS }, { ...NO_SHARE }, { ...NO_SHARE, ...NO_GOODS }]) {
      const res = await write({ ...c, ...changes });
      expect(res.status, JSON.stringify(changes)).toBe(303);
    }
    // With no share, the prefilled percentage and choice are not stored.
    const v = await lastVersion();
    expect([v.share_percent, v.share_counted_on, v.goods_units]).toEqual([null, null, null]);
  });

  it('refuses amounts, percentages, days and dates it can not read', async () => {
    const c = { client_id: String(p.clientId) };
    await refused({ ...c, price: '8.400,00' }, 'error_money', { label: 'The price' });
    await refused({ ...c, share_percent: '120' }, 'error_percent', { label: 'The revenue share' });
    await refused({ ...c, share_pay_day: '32' }, 'error_day', { label: "The day the month's share is paid" });
    await refused({ ...c, end_date: '2027-02-30' }, 'error_date', { label: 'The end date' });
  });

  it('only a provider can write one', async () => {
    const res = await p.client.post('/agreements', { client_id: String(p.clientId), ...termsForm() });
    expect(res.status).toBe(403);
  });
});
