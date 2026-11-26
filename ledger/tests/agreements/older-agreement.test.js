// An agreement signed outside the system before some rules existed is kept as it was
// signed: a requirement or a default that comes from a field or rule dated after the day
// it was signed doesn't apply to it, and its page lists those rules as newer than it.
// The same agreement signed today gets every rule. Names and amounts are made up.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, captureLog, shown } from '../helpers/worker.js';
import {
  providerAndClient, termsForm, formWithOriginal, idFrom, sign, section,
} from '../helpers/agreements.js';
import { words, fields, rules } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-label.js';
import { today } from '../../src/pages/format.js';

const t = words('agreements');
const r = words('results');
const field = (key) => fields().find((f) => f.key === key);

// Signed outside the system before the money part, the pay day and the report day
// were lines of an agreement.
const OUTSIDE_ON = '2026-11-14';
const NO_MONEY = Object.fromEntries([0, 1, 2].flatMap((i) => [
  [`money_installments_amount_${i}`, ''], [`money_installments_due_${i}`, ''],
]));
// No money part, a revenue share up to an amount and goods in units (both in termsForm),
// no pay day and no report day.
const OLDER = {
  money_part: '', ...NO_MONEY, share_pay_day: '', report_day: '', report_by: '', not_in_money_total: '8,400.00',
};

let env, dispose, log, p;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  log = captureLog();
  p = await providerAndClient(env, log);
});
afterAll(async () => { log.stop(); await dispose(); });

const agreementCount = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM agreement').first()).n;

async function refused(body, key, vars) {
  const before = await agreementCount();
  const res = await p.provider.post('/agreements', body);
  expect(res.status).toBe(400);
  expect(await res.text()).toContain(escapeHtml(t(key, vars)));
  expect(await agreementCount()).toBe(before);
}

describe('the dates in the files', () => {
  it('put the money part, the pay day and the report day after the outside day used here', () => {
    for (const key of ['money_part', 'money_installments', 'share_pay_day', 'report_day', 'report_by']) {
      expect(field(key).inForceSince > OUTSIDE_ON, key).toBe(true);
    }
  });
});

describe('signed outside the system before those rules', () => {
  let id;

  it('is accepted without them', async () => {
    const res = await p.provider.post('/agreements', formWithOriginal(p.clientId, { ...OLDER, signed_outside_on: OUTSIDE_ON }));
    expect(res.status).toBe(303);
    id = idFrom(res);
    const v = await env.DB.prepare('SELECT * FROM agreement_version WHERE agreement_id = ?').bind(id).first();
    expect([v.money_part, v.money_installments, v.share_pay_day, v.report_day]).toEqual([null, null, null, null]);
    expect(v.share_cap).toBeGreaterThan(0);
    expect(v.goods_units).toBeGreaterThan(0);
    await sign(p.provider, id);
    await sign(p.client, id);
  });

  it('shows no money part owed', async () => {
    const paid = section(await (await p.client.get(`/agreements/${id}`)).text(), 'paid');
    expect(paid).toContain(shown(t, 'paid_money_none'));
    expect(paid).not.toContain(escapeHtml(t('paid_money', { paid: 'R$ 0.00', part: 'R$ 0.00', left: 'R$ 0.00' })));
  });

  it('lists the rules it was signed without as newer than it', async () => {
    const listed = section(await (await p.provider.get(`/agreements/${id}`)).text(), 'rules').replace(/<[^>]+>/g, '');
    const plain = (rule) => escapeHtml(rule.shown.replace(/\*\*|`/g, ''));
    const fieldRule = (key) => rules().find((x) => x.file === 'each-agreement-decides.md' && x.key === key);
    for (const key of ['money_part', 'money_installments', 'share_pay_day', 'report_day']) {
      expect(listed, key).toContain(plain(fieldRule(key)));
    }
    // The hard line about the money part is there too.
    const moneyLine = rules().find((x) => x.file === 'hard-lines.md' && x.date === field('money_part').inForceSince && /in money/.test(x.text));
    expect(moneyLine).toBeTruthy();
    expect(listed).toContain(plain(moneyLine));
  });

  it('works out each month\'s share without a pay day, and shows no due day', async () => {
    // A report is for a month that is over, from the month of signing on: move the
    // signing a month back so October can be reported.
    await env.DB.prepare("UPDATE agreement SET signed_on = '2026-10-14' WHERE id = ?").bind(id).run();
    const res = await p.client.post(`/agreements/${id}/reports`, {
      period: '2026-10', revenue: '13,300.00', costs: '2,000.00', taxes: '500.00', net_profit: '1,000.00',
    });
    expect(res.status).toBe(303);
    const reports = section(await (await p.provider.get(`/agreements/${id}/reports`)).text(), 'reports');
    // (13,300.00 - 11,300.00) x 20% = 400.00.
    expect(reports).toContain(shown(r, 'report_share_no_due_day', {
      counted_on: 'revenue', figure: 'R$ 13,300.00', baseline: 'R$ 11,300.00', percent: 20, share: 'R$ 400.00',
    }));
  });

  it('a later change to it is still that agreement, so the same rules still don\'t apply', async () => {
    const res = await p.client.post(`/agreements/${id}/change`, termsForm({ ...OLDER, goods_units: '70' }));
    expect(res.status).toBe(303);
  });

  it('a refusal for something else doesn\'t ask for the rules it was signed without', async () => {
    const before = await agreementCount();
    const res = await p.provider.post('/agreements', formWithOriginal(p.clientId, { ...OLDER, signed_outside_on: OUTSIDE_ON, end_date: '' }));
    expect(res.status).toBe(400);
    const html = await res.text();
    const refusals = html.slice(html.indexOf('role="alert"'), html.indexOf('</div>', html.indexOf('role="alert"')));
    expect(refusals).toContain(escapeHtml(t('error_required', { label: field('end_date').label })));
    expect(refusals).not.toContain(escapeHtml(t('error_installments_missing')));
    for (const key of ['money_part', 'share_pay_day', 'report_day']) expect(refusals).not.toContain(escapeHtml(field(key).label));
    expect(await agreementCount()).toBe(before);
  });
});

describe('the same agreement signed in the system, or outside after those rules', () => {
  const cases = {
    'signed in the system': (changes) => ({ client_id: String(p.clientId), ...termsForm(changes) }),
    'signed outside today': (changes) => formWithOriginal(p.clientId, { ...changes, signed_outside_on: today(env) }),
  };
  for (const [name, body] of Object.entries(cases)) {
    it(`${name}: refused for each missing piece`, async () => {
      // An empty money part gets the default, and then needs its installments.
      await refused(body({ money_part: '', ...NO_MONEY }), 'error_installments_missing');
      await refused(body({ money_part: '0', ...NO_MONEY }), 'error_money_part_zero');
      await refused(body({ share_pay_day: '' }), 'error_share_line_missing', { label: field('share_pay_day').label });
      await refused(body({ report_day: '' }), 'error_share_line_missing', { label: field('report_day').label });
      await refused(body({ report_by: '' }), 'error_share_line_missing', { label: field('report_by').label });
    });
  }
});
