// The version in force, read on an agreement's page (B5, Marcelo's check of 27 November):
// what the client pays as figures in a plate, every term as a row of a table, never a
// sentence carrying the numbers. And plain http always goes to https.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup, browser } from '../helpers/worker.js';
import { seedAgreement } from '../helpers/fixtures.js';
import { figures } from '../helpers/agreements.js';
import worker from '../../src/index.js';

let env, dispose, html;
beforeAll(async () => {
  ({ env, dispose } = await setup());
  const made = await seedAgreement(env.DB, { madeUp: true });
  html = await (await browser(env).post(`/look-inside/${made.agreementId}`)).text();
});
afterAll(() => dispose());

const inForce = () => html.match(/<section id="in-force">([^]*?)<\/section>/)?.[1] ?? '';

describe('the version in force', () => {
  it('shows what the client pays as figures', () => {
    expect(figures(inForce())).toMatchObject({
      'terms.money': 'R$ 1,680.00', 'terms.goods': 'R$ 3,102.00', 'terms.share': 'R$ 5,200.00',
      'terms.units': '66 × R$ 47.00', 'terms.rate': '20% above R$ 11,300.00 a month',
    });
    // The box comes before the signatures: what was agreed first, who signed after.
    expect(inForce().indexOf('data-plate="terms"')).toBeLessThan(inForce().indexOf('Signed by'));
  });

  it('lays every term out as a table row, with no loose list of terms', () => {
    const s = inForce();
    expect(s).toContain('<tr data-term="price"><th scope="row">');
    expect(s).toContain('<tr data-term="goods_unit_price">');
    expect(s).not.toMatch(/<dl>\s*<dt>/);
  });
});

describe('the sum of what the client pays', () => {
  it('is the money part plus the total not paid in money, and is left out when no total is stored', async () => {
    const { showTerms } = await import('../../src/agreements/terms-form.js');
    const row = { price: 1000000, money_part: 200000, not_in_money_total: 1066640, goods_units: 50, goods_unit_price: 10000, goods_unit: 't-shirts', share_cap: 566640, share_percent: 20, baseline: 500000 };
    expect(figures(showTerms(row, env).join(''))).toMatchObject({ 'terms.all': 'R$ 12,666.40', 'terms.added': 'R$ 2,666.40' });
    expect(figures(showTerms({ ...row, not_in_money_total: null }, env).join(''))['terms.all']).toBeUndefined();
  });
});

describe('plain http', () => {
  it('goes to https on the live address, and stays on http on the Mac', async () => {
    const res = await worker.fetch(new Request('http://vertercommons.org/look-inside?x=1'), env);
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe('https://vertercommons.org/look-inside?x=1');
    expect((await worker.fetch(new Request('http://localhost:8787/docs'), env)).status).toBe(200);
  });
});
