// The homepage network and its totals: first names, threads and sums only, checked by
// must-never 2 before they are drawn; names carry no tag (the notice at the top says it).
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { setup, browser } from '../helpers/worker.js';
import { seedAgreement, insert, VERSION_ONE } from '../helpers/fixtures.js';
import { words, homepageSteps } from '../../src/commons.js';
import { escapeHtml } from '../../src/guards/made-up-notice.js';
import { today } from '../../src/pages/format.js';

const t = words('home');

describe('the homepage before anyone is in the network', () => {
  let env, dispose, html;
  beforeAll(async () => {
    ({ env, dispose } = await setup());
    html = await (await browser(env).get('/')).text();
  });
  afterAll(() => dispose());

  it('says nobody is in it yet, and shows totals of zero', () => {
    expect(html).toContain(escapeHtml(t('network_none_title')));
    expect(html).toContain(escapeHtml(t('totals_title')));
    expect(html).not.toContain('<svg class="myc');
  });

  it('shows the steps of an agreement as a row of knots, tied in the page as sent, then the limit', () => {
    const { steps, note } = homepageSteps();
    expect(html.match(/<li class="step done"/g)).toHaveLength(steps.length);
    for (const s of steps) expect(html).toContain(escapeHtml(s));
    expect(html).toContain(escapeHtml(note));
  });

  it('shows the network before the steps', () => {
    expect(html.indexOf('id="network"')).toBeLessThan(html.indexOf('id="steps"'));
  });

  it('offers the look-inside view to everyone', () => {
    expect(html).toContain('href="/look-inside"');
    expect(html).toContain(escapeHtml(t('look_inside_button')));
  });
});

describe('the homepage with agreements in the ledger', () => {
  let env, dispose, html, made, real;
  beforeAll(async () => {
    ({ env, dispose } = await setup());
    made = await seedAgreement(env.DB, { madeUp: true });
    real = await seedAgreement(env.DB, {
      madeUp: false,
      provider: { first_name: 'Quillo', last_name: 'Thrumbleton' },
      client: { first_name: 'Ressa', last_name: 'Vandermoot' },
    });
    // A payment equal to one of the agreement's installments, today: the total of money
    // paid in the last 30 days is then exactly that installment's amount.
    const installment = JSON.parse(VERSION_ONE.money_installments)[0].amount;
    await insert(env.DB, 'entry', {
      agreement_id: real.agreementId, kind: 'money installment', amount: installment, on_date: today(env), entered_by: real.providerId,
    });
    html = await (await browser(env).get('/')).text();
  });
  afterAll(() => dispose());

  it('draws everyone in a signed agreement by first name, and never a last name', () => {
    for (const first of ['Plimby', 'Vostra', 'Quillo', 'Ressa']) expect(html).toContain(`>${first}</text>`);
    for (const last of ['Ploffington', 'Grumblewick', 'Thrumbleton', 'Vandermoot']) expect(html).not.toContain(last);
  });

  it('draws a made-up person and a real one the same way, by role only, with no made-up tag', () => {
    expect(html.match(/<g class="pn" /g)).toHaveLength(8); // four people, drawn wide and narrow
    // two providers (filled knots) and two clients (open knots), made up or not
    expect(html.match(/class="kc f-ink s-ink"[^>]*r="7"/g)).toHaveLength(4);
    expect(html.match(/class="kc f-paper s-ink"[^>]*r="7"/g)).toHaveLength(4);
    expect(html).not.toContain('MADE UP');
    expect(html).not.toContain('class="pn mu"');
  });

  it('says what the knots mean, and lets a name be pressed to light its threads', () => {
    expect(html).toContain(escapeHtml(t('network_key')));
    expect(html).toContain(`data-press="${escapeHtml(t('network_press', { name: 'Plimby' }))}"`);
    expect(html).toMatch(/<path class="th" data-a="\d+" data-b="\d+"/);
  });

  it('names the drawing for a screen reader with the names and the connections', () => {
    expect(html).toContain(`aria-label="${escapeHtml(t('network_label', { names: 'Plimby, Vostra, Quillo and Ressa', count: 2 }))}"`);
  });

  it('shows a total even when it equals one agreement\'s amount: a sum is not an agreement\'s amount', () => {
    expect(html).toContain('R$ 560.00');
    expect(html).not.toContain(escapeHtml(words('common')('error_title')));
  });

  it('shows no good or service by name', () => {
    expect(html.toLowerCase()).not.toContain(VERSION_ONE.goods_unit);
  });
});

// A ledger ahead of UTC reaches its today hours before UTC does: a payment dated the
// ledger's today is in the last 30 days as soon as that day has begun where the ledger is.
describe('the homepage of a ledger ahead of UTC, early on its day', () => {
  // 01:30 on 26 Nov 2026 in Pacific/Auckland; still the 25th in UTC.
  const EARLY = new Date('2026-11-25T12:30:00.000Z');
  let env, dispose, html;
  beforeAll(async () => {
    ({ env, dispose } = await setup({ LEDGER_TIMEZONE: 'Pacific/Auckland' }));
    const real = await seedAgreement(env.DB, { madeUp: false });
    const installment = JSON.parse(VERSION_ONE.money_installments)[0].amount;
    expect(today(env, EARLY)).toBe('2026-11-26');
    await insert(env.DB, 'entry', {
      agreement_id: real.agreementId, kind: 'money installment', amount: installment, on_date: today(env, EARLY), entered_by: real.providerId,
    });
    // Only the clock the Worker reads is moved; the database keeps its own.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(EARLY);
    try {
      html = await (await browser(env).get('/')).text();
    } finally {
      vi.useRealTimers();
    }
  });
  afterAll(() => dispose());

  it('counts the payment dated the ledger\'s today', () => {
    expect(html).toContain('R$ 560.00');
  });
});
