// Contributing: what running the ledger costs, how much was contributed, and the ways
// to contribute (once, every month, or the 2% a provider is asked for). Open to
// everyone, with or without an account: contributing isn't using the platform.
// All of it is test payments during the alpha.
import { words, costs } from '../commons.js';
import { html, say } from '../pages/html.js';
import { button, drawer, linkButton, bigNumber, alert } from '../pages/parts.js';
import { plateOf } from '../pages/people-parts.js';
import { page, redirect, notFound } from '../pages/layout.js';
import { field, readForm } from '../pages/form.js';
import { parseMoney, formatMoney, formatDate } from '../pages/format.js';
import { idFrom } from '../marketplace/listings.js';
import { liveEntries } from '../agreements/read.js';
import { plate, fig } from '../agreements/page.js';
import { receivedThroughLedger, twoPercentOf } from '../money/received.js';
import { acceptedCurrentTerms } from '../guards/index.js';
import { termsVersion } from '../accounts/terms-version.js';
import {
  cardsAreSetUp, createPaymentPage, readPaymentPage, stopMonthly, PaymentError,
} from '../stripe.js';

const t = words('contribute');
const common = words('common');
const KINDS = { once: 'one-off', monthly: 'monthly', two: 'suggested two percent' };
const LINE = { once: 'line_once', monthly: 'line_monthly', two: 'line_two_percent' };
const PAGE_MINUTES = 31;

// What this provider received through the ledger, what 2% of it comes to, and what
// they already contributed as their 2%.
export async function twoPercentFor(db, person) {
  const { results: agreements } = await db.prepare('SELECT id FROM agreement WHERE provider_id = ? AND signed_on IS NOT NULL').bind(person.id).all();
  const list = [];
  for (const a of agreements) {
    const version = await db.prepare(
      `SELECT v.* FROM agreement_version v WHERE v.agreement_id = ?
          AND (SELECT COUNT(*) FROM signature s WHERE s.version_id = v.id) = 2 ORDER BY v.version DESC LIMIT 1`,
    ).bind(a.id).first();
    const { results: entries } = await db.prepare('SELECT * FROM entry WHERE agreement_id = ? ORDER BY on_date, id').bind(a.id).all();
    list.push({ version, entries: liveEntries(entries) });
  }
  const received = receivedThroughLedger(list);
  const given = (await db.prepare("SELECT COALESCE(SUM(amount), 0) AS n FROM contribution WHERE person_id = ? AND kind = 'suggested two percent'").bind(person.id).first()).n;
  return { received, suggested: twoPercentOf(received), given };
}

async function contributePage(ctx, { error = null, notice = null, status = 200, values = {} } = {}) {
  const m = (c) => formatMoney(c, ctx.env);
  const c = costs();
  const total = (await ctx.db.prepare('SELECT COALESCE(SUM(amount), 0) AS n FROM contribution').first()).n;
  // What this person gave, kept apart from everyone's total so the two can't be confused.
  const mine = ctx.person
    ? (await ctx.db.prepare('SELECT COALESCE(SUM(amount), 0) AS n FROM contribution WHERE person_id = ?').bind(ctx.person.id).first()).n : 0;
  const ready = cardsAreSetUp(ctx.env);
  const monthly = ctx.person
    ? (await ctx.db.prepare('SELECT * FROM monthly_contribution WHERE person_id = ? ORDER BY id DESC').bind(ctx.person.id).all()).results : [];
  // The 2% is worked out from the provider's agreements, so it shows only to someone who
  // accepted the terms as they read now; the rest of this page is open to everyone.
  const usesPlatform = ctx.person && acceptedCurrentTerms(ctx.person, await termsVersion());
  const two = usesPlatform && ctx.person.is_provider === 1 ? await twoPercentFor(ctx.db, ctx.person) : null;
  const amountForm = (kind, words, value = '') => html`<form method="post" action="/contribute">
      <input type="hidden" name="kind" value="${kind}">
      ${field({ name: 'amount', label: t('amount_label'), value: values.kind === kind ? (values.amount ?? value) : value, inputmode: 'decimal' })}
      <div class="actions">${button(words)}</div></form>`;
  // What it costs a month, line by line, as a table with its total.
  const costTable = html`<table class="tbl vc-table" data-table="costs">
      <thead><tr><th scope="col">${t('cost_col_what')}</th><th scope="col" class="n">${t('cost_col_month')}</th></tr></thead>
      <tbody>${c.lines.map((l) => html`<tr data-cost="${l.label}"><td>${l.label}</td><td class="n">${m(l.amount)}</td></tr>`)}
        <tr class="vc-total" data-cost="total"><td><strong>${t('cost_total_row')}</strong></td><td class="n"><strong>${m(c.total)}</strong></td></tr></tbody>
    </table>`;
  // A monthly contribution of this person's: how much, since when, and the button to stop it.
  const monthlyRow = (s) => html`<div class="vc-monthly" data-monthly="${s.stopped_at ? 'stopped' : 'on'}"><dl>
      ${fig('monthly.amount', t('cost_col_month'), m(s.amount), { lead: true })}
      ${fig('monthly.since', t('fig_since'), formatDate(s.started_at, ctx.env))}
      ${s.stopped_at ? fig('monthly.stopped', t('fig_stopped_on'), formatDate(s.stopped_at, ctx.env)) : ''}</dl>
      ${s.stopped_at ? '' : html`<form method="post" class="only-button" action="/contribute/stop"><input type="hidden" name="id" value="${s.id}">${button(t('monthly_stop'), { look: 'bark', small: true })}</form>`}</div>`;
  return page(ctx, {
    title: t('title'),
    status,
    body: html`${notice ? alert(notice.kind, notice.text, '') : ''}
      <p>${say(t, 'intro')}</p>
      <div class="vc-contrib-figs">
        ${bigNumber(t('fig_contributions_title'), m(total), say(common, 'bar_test_money'), html` data-big="contributed.everyone"`)}
        ${mine > 0 ? bigNumber(t('fig_from_you'), m(mine), '', html` data-big="contributed.yours"`) : ''}
      </div>
      <p>${say(t, 'where')}</p>
      ${drawer(say(t, 'costs_title'), costTable, { level: 3 })}
      ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
      ${ready ? html`${alert('info', t('test_title'), say(t, 'alpha_note'))}
        <div class="vc-contrib-ways">
        ${plateOf(t('once_title'), amountForm('once', t('once_button')), { attrs: html` id="once"` })}
        ${plateOf(t('monthly_title'), html`${monthly.map(monthlyRow)}
          ${ctx.person ? amountForm('monthly', t('monthly_button')) : html`<p class="vc-pnote">${say(t, 'monthly_sign_in')}</p><div class="actions">${linkButton('/sign-in', say(words('common'), 'nav_sign_in'), { look: 'bark', small: true })}</div>`}`, { attrs: html` id="monthly"` })}
        </div>` : alert('warning', say(t, 'not_set_up'), '')}
      ${two ? html`<section id="two-percent"><h2>${t('two_percent_title')}</h2>
        ${two.received > 0 ? html`<div class="vc-plates one">${plate('two', null, [
          fig('two.received', t('fig_received'), m(two.received)),
          fig('two.suggested', t('fig_two_percent'), m(two.suggested)),
          fig('two.given', t('fig_given'), m(two.given), { lead: true }),
        ], two.suggested ? two.given / two.suggested : null)}</div><p class="help-under">${say(t, 'two_percent_what')}</p>
          ${ready && two.suggested > two.given ? html`<form method="post" class="only-button" action="/contribute">
            <input type="hidden" name="kind" value="two">
            ${button(say(t, 'two_percent_button', { amount: m(two.suggested - two.given) }))}</form>` : ''}` : html`<p>${say(t, 'two_percent_none')}</p>`}
      </section>` : ''}`,
  });
}

async function start(ctx) {
  const values = await readForm(ctx.request);
  const refuse = (key, status = 400) => contributePage(ctx, { error: t(key), status, values });
  const kind = values.kind;
  if (!(kind in KINDS)) return notFound(ctx);
  if (!cardsAreSetUp(ctx.env)) return refuse('not_set_up', 503);
  // A monthly contribution needs someone to stop it; the 2% is a provider's.
  if (kind === 'monthly' && !ctx.person) return refuse('monthly_sign_in', 403);
  if (kind === 'two' && (ctx.person?.is_provider !== 1 || !acceptedCurrentTerms(ctx.person, await termsVersion()))) return notFound(ctx);
  // What a person chooses to give is theirs to type. The 2% isn't: it is worked out here
  // from the provider's own agreements, never read from the form.
  let amount;
  if (kind === 'two') {
    const two = await twoPercentFor(ctx.db, ctx.person);
    amount = two.suggested - two.given;
    if (amount <= 0) return redirect('/contribute#two-percent');
  } else {
    amount = parseMoney(values.amount);
    if (amount === null || amount <= 0) return refuse('error_amount');
  }
  let session;
  try {
    session = await createPaymentPage(ctx.env, {
      name: t(LINE[kind]),
      unitAmount: amount,
      quantity: 1,
      currency: ctx.env.LEDGER_CURRENCY || 'BRL',
      successUrl: `${ctx.url.origin}/contribute/done?page={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${ctx.url.origin}/contribute`,
      metadata: { kind: 'contribution', as: KINDS[kind], person: ctx.person?.id ?? null },
      expiresAt: new Date(Date.now() + PAGE_MINUTES * 60_000),
      monthly: kind === 'monthly',
    });
  } catch (e) {
    if (!(e instanceof PaymentError)) throw e;
    return refuse('error_page', 502);
  }
  return redirect(session.url);
}

// Writes a paid contribution once (its payment reference is unique). A monthly one is
// also kept as something its person can stop.
export async function recordContribution(db, session) {
  if (session?.payment_status !== 'paid' || session.metadata?.kind !== 'contribution') return false;
  const as = session.metadata.as;
  if (!Object.values(KINDS).includes(as) || !Number.isSafeInteger(session.amount_total) || session.amount_total < 1) return false;
  const personId = idFrom(session.metadata.person);
  await db.prepare('INSERT INTO contribution (person_id, kind, amount, payment_reference) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING')
    .bind(personId, as, session.amount_total, session.id).run();
  if (as === 'monthly' && personId !== null && session.subscription) {
    await db.prepare('INSERT INTO monthly_contribution (person_id, amount, subscription) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
      .bind(personId, session.amount_total, String(session.subscription)).run();
  }
  return true;
}

// A later month of a monthly contribution (Stripe's invoice for that month, once paid).
export async function recordMonthlyRenewal(db, invoice) {
  // Where the invoice names its subscription depends on the version of Stripe's API.
  const subscription = invoice?.subscription ?? invoice?.parent?.subscription_details?.subscription;
  if (invoice?.billing_reason !== 'subscription_cycle' || !subscription || !Number.isSafeInteger(invoice.amount_paid)) return false;
  const monthly = await db.prepare('SELECT * FROM monthly_contribution WHERE subscription = ?').bind(String(subscription)).first();
  if (!monthly || invoice.amount_paid < 1) return false;
  await db.prepare("INSERT INTO contribution (person_id, kind, amount, payment_reference) VALUES (?, 'monthly', ?, ?) ON CONFLICT DO NOTHING")
    .bind(monthly.person_id, invoice.amount_paid, invoice.id).run();
  return true;
}

async function done(ctx) {
  const pageId = ctx.url.searchParams.get('page');
  let session = null;
  if (pageId && cardsAreSetUp(ctx.env)) {
    try { session = await readPaymentPage(ctx.env, pageId); } catch (e) { if (!(e instanceof PaymentError)) throw e; }
  }
  const written = session ? await recordContribution(ctx.db, session) : false;
  return contributePage(ctx, {
    notice: written
      ? { kind: 'success', text: say(t, 'thanks', { amount: formatMoney(session.amount_total, ctx.env) }) }
      : { kind: 'info', text: say(t, 'waiting') },
  });
}

async function stop(ctx) {
  const id = idFrom((await readForm(ctx.request)).id);
  const monthly = id === null ? null : await ctx.db.prepare('SELECT * FROM monthly_contribution WHERE id = ? AND person_id = ? AND stopped_at IS NULL').bind(id, ctx.person.id).first();
  if (!monthly) return notFound(ctx);
  try {
    await stopMonthly(ctx.env, monthly.subscription);
  } catch (e) {
    if (!(e instanceof PaymentError)) throw e;
    return contributePage(ctx, { error: t('error_stop'), status: 502 });
  }
  await ctx.db.prepare("UPDATE monthly_contribution SET stopped_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").bind(monthly.id).run();
  return redirect('/contribute#monthly');
}

export const routes = [
  { method: 'GET', path: '/contribute', handler: (ctx) => contributePage(ctx) },
  { method: 'POST', path: '/contribute', handler: start },
  { method: 'GET', path: '/contribute/done', handler: done },
  { method: 'POST', path: '/contribute/stop', handler: stop, signedIn: true },
];
