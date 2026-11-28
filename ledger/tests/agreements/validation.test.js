// What the agreement form refuses (the hard lines and the rules file), and what it
// accepts, each through the Worker.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog } from '../helpers/worker.js';
import { providerAndClient, termsForm, idFrom } from '../helpers/agreements.js';
import { words } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';

const t = words('agreements');
const NO_INSTALLMENTS = Object.fromEntries([0, 1, 2].flatMap((i) => [
  [`money_installments_amount_${i}`, ''], [`money_installments_due_${i}`, ''],
]));
const NO_SHARE = {
  pays_share: '', share_percent: '', baseline: '', share_pay_day: '', report_by: '', report_day: '',
};
const NO_GOODS = { pays_goods: '', goods_unit: '', goods_units: '', goods_unit_price: '' };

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

  it('says on top how many things to fix, one link each, and marks each field', async () => {
    const html = await (await write({ what_provider_does: '', price: 'abc' })).text();
    const top = html.match(/data-error-count="(\d+)">([^]*?)<\/ul>/);
    expect(top[1]).toBe('2');
    expect(top[2]).toContain(escapeHtml(t('broke_title', { count: 2 })));
    expect([...top[2].matchAll(/<li><a href="#(f-[a-z-]+)">/g)].map((m) => m[1])).toEqual(['f-what-provider-does', 'f-price']);
    expect(html).toMatch(/id="f-price" type="text" name="price" value="abc"[^>]* aria-invalid="true"/);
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

  it('a revenue share needs all of its lines, and each refusal links to its line', async () => {
    const c = { client_id: String(p.clientId) };
    await refused({ ...c, baseline: '' }, 'error_share_line_missing', { label: 'The baseline' });
    await refused({ ...c, share_pay_day: '' }, 'error_share_line_missing', { label: "The day the month's share is paid" });
    await refused({ ...c, report_by: '' }, 'error_share_line_missing', { label: 'Who sends the report' });
    const res = await write({ ...c, report_day: '' });
    expect(await res.text()).toContain('href="#f-report-day"');
    const ok = await write({ ...c, share_counted_on: 'net profit' });
    expect(ok.status).toBe(303);
    const v = await lastVersion();
    expect([v.share_counted_on, v.report_by]).toEqual(['net profit', 'the client']);
  });

  it('works out the revenue share\'s total and the percentage added from the total', async () => {
    const res = await write({ client_id: String(p.clientId) });
    expect(res.status).toBe(303);
    const v = await lastVersion();
    // 8,302.00 not paid in money, 3,102.00 of it in jars: the share pays 5,200.00.
    expect([v.not_in_money_total, v.share_cap, v.added_percent, v.share_months]).toEqual([830200, 520000, 23.54, null]);
  });

  it('takes the percentage added instead of the total, and keeps the total it gives', async () => {
    const res = await write({ client_id: String(p.clientId), not_in_money_total: '', added_percent: '25' });
    expect(res.status).toBe(303);
    const v = await lastVersion();
    // 6,720.00 left, plus 25%: 8,400.00; minus 3,102.00 in jars: 5,298.00 in revenue share.
    expect([v.not_in_money_total, v.share_cap, v.added_percent]).toEqual([840000, 529800, 25]);
  });

  it('keeps a total a percentage can\'t hit exactly, as the two agreed it', async () => {
    // Made up, the same shape as an agreement with a third added: 9,000.00 becomes 12,000.00.
    const res = await write({
      client_id: String(p.clientId), price: '9,000.00', money_part: '1,800.00', ...NO_INSTALLMENTS,
      money_installments_amount_0: '1,800.00', money_installments_due_0: '2026-12-05',
      not_in_money_total: '9,600.00', goods_units: '100', goods_unit_price: '48.00',
    });
    expect(res.status).toBe(303);
    const v = await lastVersion();
    // 7,200.00 left with a third added is 9,600.00 exactly; 33.33% would give 9,599.76.
    expect([v.not_in_money_total, v.share_cap, v.added_percent]).toEqual([960000, 480000, 33.33]);
  });

  it('refuses a total below what is left, or no total at all', async () => {
    const c = { client_id: String(p.clientId) };
    await refused({ ...c, not_in_money_total: '6,000.00' }, 'error_total_below_rest', { rest: '6,720.00' });
    await refused({ ...c, not_in_money_total: '', added_percent: '' }, 'error_total_missing');
  });

  it('the schema also refuses a share with both an amount and a number of months', async () => {
    const id = (await env.DB.prepare('SELECT id FROM agreement LIMIT 1').first()).id;
    await expect(env.DB.prepare(
      'INSERT INTO agreement_version (agreement_id, version, written_by, diff, share_cap, share_months) VALUES (?, 9, ?, ?, 1, 1)',
    ).bind(id, p.providerId, '{}').run()).rejects.toThrow(/CHECK/);
  });

  it('goods or services need all their lines, and can\'t be worth more than the total', async () => {
    const c = { client_id: String(p.clientId) };
    await refused({ ...c, goods_units: '' }, 'error_goods_missing', { label: 'Goods or services: how many units' });
    await refused({ ...c, goods_unit_price: '0' }, 'error_unit_price_zero');
    await refused({ ...c, goods_units: 'many' }, 'error_number', { label: 'Goods or services: how many units' });
    await refused({ ...c, goods_units: '200' }, 'error_goods_over_total', {
      units: 200, worth: '9,400.00', total: '8,302.00', fit: 176,
    });
  });

  it('what goods don\'t pay goes to the revenue share, or the form says how many more units fit', async () => {
    const c = { client_id: String(p.clientId) };
    await refused({ ...c, ...NO_SHARE }, 'error_left_whole_units', { left: '5,200.00', more: 110 });
    await refused({ ...c, ...NO_SHARE, not_in_money_total: '6,750.00', goods_units: '143' }, 'error_left_not_whole_unit', { left: '29.00' });
    await refused({ ...c, goods_units: '', not_in_money_total: '3,102.00', price: '4,782.00', money_part: '1,680.00' }, 'error_goods_missing', {
      label: 'Goods or services: how many units',
    });
    await refused({ ...c, ...NO_SHARE, ...NO_GOODS }, 'error_pays_none');
  });

  it('an agreement may be paid in goods, in revenue share, in both, or all in money', async () => {
    const c = { client_id: String(p.clientId) };
    const allMoney = {
      ...NO_SHARE, ...NO_GOODS, not_in_money_total: '', money_part: '8,400.00', ...NO_INSTALLMENTS,
      money_installments_amount_0: '8,400.00', money_installments_due_0: '2026-12-05',
    };
    for (const changes of [{ ...NO_GOODS }, { ...NO_SHARE, not_in_money_total: '6,721.00', goods_units: '143' }, allMoney]) {
      const res = await write({ ...c, ...changes });
      expect(res.status, JSON.stringify(changes)).toBe(303);
    }
    // All in money: nothing else is stored, not even the prefilled percentage and choice.
    const v = await lastVersion();
    expect([v.share_percent, v.share_counted_on, v.goods_units, v.not_in_money_total, v.share_cap]).toEqual([null, null, null, null, null]);
  });

  it('refuses amounts, percentages, days and dates it can not read, and an end date in the past', async () => {
    const c = { client_id: String(p.clientId) };
    await refused({ ...c, price: '8.400,00' }, 'error_money', { label: 'The price' });
    await refused({ ...c, share_percent: '120' }, 'error_percent', { label: 'The percentage' });
    await refused({ ...c, share_pay_day: '32' }, 'error_day', { label: "The day the month's share is paid" });
    await refused({ ...c, end_date: '2027-02-30' }, 'error_date', { label: 'The end date' });
    await refused({ ...c, end_date: '2020-01-01' }, 'error_end_past');
  });

  it('a new agreement has no monthly fee: the fee lines are not stored', async () => {
    const res = await write({ client_id: String(p.clientId), monthly_fee: '69.00', fee_covers: 'Hosting.' });
    expect(res.status).toBe(303);
    const v = await lastVersion();
    expect([v.monthly_fee, v.fee_covers]).toEqual([null, null]);
  });

  it('only a provider can write one', async () => {
    const res = await p.client.post('/agreements', { client_id: String(p.clientId), ...termsForm() });
    expect(res.status).toBe(403);
  });
});
