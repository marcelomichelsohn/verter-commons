// The agreement's pages, for its two people (and, read-only, for the admin): the
// agreement itself (where it stands, what happens next, the terms, the versions), and
// its payments and units. The monthly reports are in reports.js. Built only from what
// openForParty (or openForAdmin) returned and the records read through it.
import { words, rules } from '../commons.js';
import { html, raw, say, name } from '../pages/html.js';
import { ruleText } from '../pages/rules.js';
import { page } from '../pages/layout.js';
import { box, button, drawer } from '../pages/parts.js';
import { field, form, hidden } from '../pages/form.js';
import { formatMoney, formatDate } from '../pages/format.js';
import { rulesInForce } from '../money/rules-in-force.js';
import { paidAndOwed, hasRevenueShare, hasGoods } from '../money/paid-and-owed.js';
import {
  versionsOf, waitingVersion, entriesOf, reportsOf, liveEntries, listedUnitsOf,
} from './read.js';
import { showTerms, showDiff } from './terms-form.js';
import { reportsList } from './reports.js';
import { earlierReportsOf } from './read.js';

const t = words('agreements');

// ---------- the kinds of entries ----------

// The kinds a person records by hand. A 'sale' entry is written only by the marketplace.
export const HAND_KINDS = ['money installment', 'revenue-share payment', 'unit used', 'unit given', 'fee'];
export const UNIT_KINDS = new Set(['unit used', 'unit given', 'sale']);
export const kindWord = (kind) => t(`kind_${kind.replace(/[ -]/g, '_')}`);

// The kinds that fit the version in force.
export function kindsFor(version) {
  return HAND_KINDS.filter((k) => {
    if (k === 'fee') return version.monthly_fee != null;
    if (k === 'money installment') return (version.money_part ?? 0) > 0;
    if (k === 'revenue-share payment') return hasRevenueShare(version);
    if (UNIT_KINDS.has(k)) return hasGoods(version);
    return true;
  });
}

// The links between the agreement's pages.
export function pagesNav(opened, here) {
  const id = opened.agreement.id;
  const links = [['agreement', `/agreements/${id}`, 'agreement_link'], ['payments', `/agreements/${id}/payments`, 'payments_link']];
  if (opened.inForce && hasRevenueShare(opened.inForce)) links.push(['reports', `/agreements/${id}/reports`, 'reports_link']);
  if (opened.inForce && hasGoods(opened.inForce)) links.push(['listings', `/agreements/${id}/listings`, 'listings_link']);
  return html`<nav aria-label="${t('page_title')}"><p>${links.filter(([k]) => k !== here)
    .map(([, href, key], i) => html`${i ? ' · ' : ''}<a href="${href}">${say(t, key)}</a>`)}</p></nav>`;
}

// ---------- paid so far and still owed ----------

// An agreement signed before the money part was a rule can have none.
const noMoneyPart = (p) => p.money.part === 0 && p.money.installments.length === 0 && p.money.paid === 0;

export function paidSection(opened, entries, reports, env, listed = 0) {
  if (!opened.inForce) return html`<section id="paid"><h2>${t('paid_title')}</h2><p>${say(t, 'paid_not_in_force')}</p></section>`;
  const p = paidAndOwed({ version: opened.inForce, entries: liveEntries(entries), reports, listed });
  const m = (c) => formatMoney(c, env);
  return html`<section id="paid">
    <h2>${t('paid_title')}</h2>
    ${noMoneyPart(p) ? html`<p>${say(t, 'paid_money_none')}</p>` : html`
    <p>${say(t, 'paid_money', { paid: m(p.money.paid), part: m(p.money.part), left: m(p.money.left) })}</p>
    <ul>${p.money.installments.map((i) => html`<li>${say(t, 'paid_installment', {
      amount: m(i.amount), date: formatDate(i.due), status: t(i.covered ? 'installment_covered' : 'installment_open'),
    })}</li>`)}</ul>`}
    ${p.share && p.share.cap != null ? html`<p>${say(t, 'paid_share_cap', { paid: m(p.share.paid), left: m(p.share.left), cap: m(p.share.cap) })}</p>` : ''}
    ${p.share && p.share.cap == null ? html`<p>${say(t, 'paid_share_months', {
      paid: m(p.share.paid), counted: p.share.counted, months: p.share.months, left: p.share.left,
    })}</p>` : ''}
    ${p.goods ? html`<p>${say(t, 'paid_goods', p.goods)}</p>` : ''}
    ${opened.inForce.monthly_fee != null ? html`<p>${say(t, 'paid_fees', { paid: m(p.fees.paid) })}</p>` : ''}
  </section>`;
}

// ---------- versions and signatures ----------

// For an agreement signed outside the system, version 1's two records are not the
// original signatures: they say the provider recorded it here and the client confirmed it.
const isOutsideRecord = (opened, version) => Boolean(opened.agreement.signed_outside_on) && version.version === 1;

function signatureLines(opened, version, env) {
  const outside = isOutsideRecord(opened, version);
  return [opened.provider, opened.client].map((p) => {
    const sig = version.signatures.find((s) => s.person_id === p.id);
    const isProvider = p.id === opened.provider.id;
    if (sig) {
      const key = outside ? (isProvider ? 'recorded_by' : 'confirmed_by') : 'signed_by';
      return html`<li>${say(t, key, { name: name(p), date: formatDate(sig.signed_at, env) })}</li>`;
    }
    const key = outside ? (isProvider ? 'not_recorded_yet' : 'not_confirmed_yet') : 'not_signed_yet';
    return html`<li>${say(t, key, { name: name(p) })}</li>`;
  });
}

function signaturesBlock(opened, version, env) {
  const title = isOutsideRecord(opened, version) ? 'confirmations_title' : 'signatures_title';
  return html`<h3>${t(title)}</h3><ul>${signatureLines(opened, version, env)}</ul>`;
}

const hasSigned = (version, person) => version.signatures.some((s) => s.person_id === person.id);

// The first version is signed by the provider first: the client signs what the
// provider has already put their name to.
export const mustWaitForProvider = (opened, version) => !opened.inForce && opened.role === 'client'
  && !hasSigned(version, opened.provider);

function signButton(opened, version) {
  if (hasSigned(version, opened.me) || mustWaitForProvider(opened, version)) return '';
  let key = 'sign_button';
  if (isOutsideRecord(opened, version)) key = opened.role === 'provider' ? 'record_button' : 'confirm_button';
  return form({ action: `/agreements/${opened.agreement.id}/sign`, button: t(key), fields: [hidden('version_id', version.id)] });
}

function withdrawButton(opened, version) {
  if (version.written_by !== opened.me.id) return '';
  return html`<p>${say(t, 'withdraw_note')}</p>${form({
    action: `/agreements/${opened.agreement.id}/withdraw`, button: t('withdraw_button'), fields: [hidden('version_id', version.id)], look: 'bark',
  })}`;
}

const writtenLine = (version, people, env) => say(t, 'version_written', {
  number: version.version, name: name(people[version.written_by]), date: formatDate(version.written_at, env),
});

function historyStatus(opened, version, waiting) {
  if (opened.inForce && version.id === opened.inForce.id) return t('history_in_force');
  if (waiting && version.id === waiting.id) return t('history_waiting');
  return t('history_replaced');
}

function rulesSection(opened) {
  const signedOn = opened.agreement.signed_on;
  if (!signedOn) return '';
  const later = rulesInForce(signedOn, rules());
  return html`<section id="rules">${drawer(t('rules_after_title'), html`
    ${later.length === 0 ? html`<p>${say(t, 'rules_after_none', { date: formatDate(signedOn) })}</p>` : html`
      <p>${say(t, 'rules_after_intro', { date: formatDate(signedOn) })}</p>
      <ul>${later.map((r) => html`<li>${ruleText(r)}</li>`)}</ul>`}`)}
  </section>`;
}

// ---------- drawers ----------

// What a person doesn't need to act on right now sits closed under its heading, and
// opens on a click (style/CONTEXT.md, the first law). Open on the page: where the
// agreement stands, the next step, a change waiting for signatures.
export { drawer } from '../pages/parts.js';

// ---------- what happens next ----------

// The link to the agreement, to send to the other person, with a button that copies it.
function linkToSend(ctx, opened) {
  const url = `${new URL(ctx.request.url).origin}/agreements/${opened.agreement.id}`;
  return html`<div class="copyline">${box({
    id: 'link-to-send', label: t('copy_link_button'), control: html`<input id="link-to-send" type="text" readonly value="${url}" data-link>`,
  })}
    ${button(t('copy_link_button'), { type: 'button', look: 'bark', small: true, attrs: html` data-copy data-done="${t('link_copied')}"` })}</div>
    ${raw(`<script>
(() => { const b = document.querySelector('[data-copy]'); if (!b) return; const i = document.querySelector('[data-link]');
  b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(i.value); } catch { i.select(); document.execCommand('copy'); } b.querySelector('.w').textContent = b.dataset.done; }); })();
</script>`)}`;
}

// The next step for the person looking, by where the agreement stands.
function nextStep(ctx, opened, waiting) {
  if (!waiting) return '';
  const me = opened.me;
  const other = opened.other;
  const firstVersion = !opened.inForce;
  let body;
  if (!hasSigned(waiting, me)) {
    if (mustWaitForProvider(opened, waiting)) body = html`<p>${say(t, 'next_client_wait_provider', { provider: name(opened.provider) })}</p>`;
    else if (!firstVersion) body = html`<p>${say(t, 'next_you_sign_change')}</p>`;
    else if (opened.role === 'provider') body = html`<p>${say(t, 'next_provider_sign')}</p>`;
    else body = html`<p>${say(t, 'next_client_sign', { provider: name(opened.provider) })}</p>`;
    body = html`${body}${signButton(opened, waiting)}`;
  } else if (opened.role === 'provider' && firstVersion) {
    body = html`<p>${say(t, 'next_tell_client', { client: name(opened.client) })}</p>${linkToSend(ctx, opened)}`;
  } else {
    body = html`<p>${say(t, 'next_waiting_for', { name: name(other) })}</p>${linkToSend(ctx, opened)}`;
  }
  return html`<section id="next"><h2>${t('next_title')}</h2>${body}
    <p><a href="/agreements/${opened.agreement.id}/change">${say(t, 'change_link')}</a></p></section>`;
}

// ---------- the agreement's page ----------

//   error         a refusal to show at the top
//   readOnly      the same content with no form, button or link to the original, for the admin
//   notice        a line shown first (the admin's: this opening was recorded)
//   title         the page's title, if not the agreement page's own
export async function agreementPage(ctx, opened, {
  error = null, status = 200, readOnly = false, notice = null, title = t('page_title'),
} = {}) {
  const { db, env } = ctx;
  const versions = await versionsOf(db, opened);
  const waiting = waitingVersion(opened, versions);
  const entries = await entriesOf(db, opened);
  const reports = await reportsOf(db, opened);
  const listed = await listedUnitsOf(db, opened);
  const people = { [opened.provider.id]: opened.provider, [opened.client.id]: opened.client };
  const inForce = opened.inForce ? versions.find((v) => v.id === opened.inForce.id) : null;
  const id = opened.agreement.id;

  return page(ctx, {
    title,
    status,
    body: html`${notice ? html`<p class="notice" role="note">${notice}</p>` : ''}
      <p>${say(t, 'page_between', { provider: name(opened.provider), client: name(opened.client) })}</p>
      ${opened.agreement.signed_outside_on ? html`<p>${say(t, 'outside_note', { date: formatDate(opened.agreement.signed_outside_on) })}
        ${readOnly ? '' : html`<a href="/agreements/${id}/original">${say(t, 'outside_download')}</a>`}</p>` : ''}
      ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
      ${versions.length === 0 ? html`<p>${say(t, 'withdrawn_note')}</p>` : ''}
      ${paidSection(opened, entries, reports, env, listed)}

      ${readOnly ? '' : nextStep(ctx, opened, waiting)}
      ${readOnly ? '' : pagesNav(opened, 'agreement')}

      ${waiting ? html`<section id="waiting">
        <h2>${t('waiting_title')}</h2>
        <p>${writtenLine(waiting, people, env)}</p>
        ${inForce ? html`<p>${say(t, 'waiting_intro')}</p>${showDiff(JSON.parse(waiting.diff), env)}` : html`${waiting.diff ? showDiff(JSON.parse(waiting.diff), env) : ''}${showTerms(waiting, env)}`}
        ${signaturesBlock(opened, waiting, env)}
        ${readOnly ? '' : withdrawButton(opened, waiting)}
      </section>` : ''}


      <section id="in-force">
        ${inForce ? drawer(t('in_force_title'), html`<p>${writtenLine(inForce, people, env)}</p>
          ${signaturesBlock(opened, inForce, env)}
          ${showTerms(inForce, env)}
          ${!waiting && !readOnly ? html`<p><a href="/agreements/${id}/change">${say(t, 'change_link')}</a></p>` : ''}`)
          : html`<h2>${t('in_force_title')}</h2><p>${say(t, 'none_in_force')}</p>`}
      </section>

      ${rulesSection(opened)}

      <section id="history">${drawer(t('history_title'), html`
        <ul>${versions.map((v) => html`<li>${say(t, 'history_line', {
          number: v.version, name: name(people[v.written_by]), date: formatDate(v.written_at, env), status: historyStatus(opened, v, waiting),
        })}${v.diff ? showDiff(JSON.parse(v.diff), env) : ''}</li>`)}</ul>`)}
      </section>
      ${readOnly ? html`<section id="entries">${drawer(t('payments_title'), html`
        ${entries.length ? html`<ul>${entryLines(opened, entries, people, env, false)}</ul>` : html`<p>${say(t, 'entries_none')}</p>`}`)}</section>
        ${inForce && hasRevenueShare(inForce) ? html`<section id="reports">${drawer(t('reports_link'), html`
          ${reportsList(ctx, opened, { reports, entries, earlier: await earlierReportsOf(db, opened), people })}`)}</section>` : ''}` : ''}`,
  });
}

// ---------- payments and units ----------

function entryText(e, people, env) {
  // A sale is written by the marketplace when a payment is confirmed, not entered by
  // either of the two people (the buyer isn't one of them), so its line names nobody.
  if (e.kind === 'sale') {
    return say(t, 'entry_line_sale', {
      date: formatDate(e.on_date), kind: kindWord(e.kind), units: e.units, amount: formatMoney(e.amount, env), entered: formatDate(e.entered_at, env),
    });
  }
  const vars = {
    date: formatDate(e.on_date), kind: kindWord(e.kind), name: name(people[e.entered_by]), entered: formatDate(e.entered_at, env),
  };
  return UNIT_KINDS.has(e.kind)
    ? say(t, 'entry_line_units', { ...vars, units: e.units })
    : say(t, 'entry_line_amount', { ...vars, amount: formatMoney(e.amount, env) });
}

// Every line, oldest first; a replaced line is crossed out with who corrected it.
function entryLines(opened, entries, people, env, canCorrect) {
  const byCorrected = new Map(entries.filter((e) => e.corrects_id != null).map((e) => [e.corrects_id, e]));
  const id = opened.agreement.id;
  return entries.filter((e) => e.removed !== 1).map((e) => {
    const by = byCorrected.get(e.id);
    const text = entryText(e, people, env);
    if (by) {
      return html`<li><del>${text}</del> ${say(t, by.removed === 1 ? 'entry_removed' : 'entry_corrected', {
        name: name(people[by.entered_by]), date: formatDate(by.entered_at, env),
      })}</li>`;
    }
    // Only the link here: removing can't be undone, so its button lives with the line's own
    // correction (style/CONTEXT.md, the second rule).
    const tools = canCorrect && e.kind !== 'sale' ? html` <a href="/agreements/${id}/payments?correct=${e.id}#correct">${say(t, 'correct_button')}</a>` : '';
    return html`<li>${text}${e.corrects_id != null ? html` <small>${say(t, 'entry_is_correction')}</small>` : ''}${tools}</li>`;
  });
}

// A payment has an amount and no units; units used or given have units and no amount.
// The script shows only the field that fits the kind chosen; without it both show, and
// the server reads only the one that fits (readEntry).
function entryFields(version, values) {
  const isUnits = UNIT_KINDS.has(values.kind);
  const isMoney = values.kind && !isUnits;
  return [
    field({
      name: 'kind', type: 'radio', label: t('entry_kind_label'), value: values.kind,
      options: kindsFor(version).map((k) => ({ value: k, label: kindWord(k) })),
    }),
    html`<span data-entry="amount"${isUnits ? html` hidden` : ''}>${field({
      name: 'amount', label: t('entry_amount_label'), value: isUnits ? '' : values.amount, help: t('entry_amount_help'), required: false, inputmode: 'decimal',
    })}</span>`,
    html`<span data-entry="units"${isMoney ? html` hidden` : ''}>${field({
      name: 'units', label: t('entry_units_label'), value: isMoney ? '' : values.units, help: t('entry_units_help'), required: false, inputmode: 'numeric',
    })}</span>`,
    field({ name: 'on_date', type: 'date', label: t('entry_date_label'), value: values.on_date }),
    raw(`<script>
(() => {
  const f = document.currentScript.closest('form');
  const units = ${JSON.stringify([...UNIT_KINDS])};
  const show = () => {
    const k = f.querySelector('[name=kind]:checked');
    const u = k && units.includes(k.value);
    f.querySelector('[data-entry=amount]').hidden = !k || u;
    f.querySelector('[data-entry=units]').hidden = !k || !u;
    if (k) (u ? f.elements.amount : f.elements.units).value = '';
  };
  f.addEventListener('change', (e) => { if (e.target.name === 'kind') show(); });
  show();
})();
</script>`),
  ];
}

//   values      what was typed, to show again
//   correcting  the entry being corrected (its form is shown), or null
export async function paymentsPage(ctx, opened, {
  error = null, values = {}, correcting = null, status = 200,
} = {}) {
  const { db, env } = ctx;
  const entries = await entriesOf(db, opened);
  const reports = await reportsOf(db, opened);
  const listed = await listedUnitsOf(db, opened);
  const people = { [opened.provider.id]: opened.provider, [opened.client.id]: opened.client };
  const version = opened.inForce;
  const id = opened.agreement.id;
  const lines = entryLines(opened, entries, people, env, Boolean(version));
  const fromEntry = (e) => ({
    kind: e.kind, amount: e.amount != null ? (e.amount / 100).toFixed(2) : '', units: e.units != null ? String(e.units) : '', on_date: e.on_date,
  });
  return page(ctx, {
    title: t('payments_title'),
    status,
    body: html`<p>${say(t, 'page_between', { provider: name(opened.provider), client: name(opened.client) })}</p>
      ${pagesNav(opened, 'payments')}
      ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
      <p>${say(t, 'payments_intro')}</p>
      ${paidSection(opened, entries, reports, env, listed)}
      <section id="entries">
        ${lines.length === 0 ? html`<p>${say(t, 'entries_none')}</p>` : html`<ul>${lines}</ul>`}
      </section>
      ${version && correcting ? html`<section id="correct"><h2>${t('correct_title')}</h2>
        <p>${entryText(correcting, people, env)}</p><p>${say(t, 'correct_intro')}</p>
        ${form({
          action: `/agreements/${id}/payments/${correcting.id}/correct`,
          button: t('correct_save_button'),
          fields: entryFields(version, Object.keys(values).length ? values : fromEntry(correcting)),
        })}
        <p>${say(t, 'remove_note')}</p>
        ${form({ action: `/agreements/${id}/payments/${correcting.id}/remove`, button: t('remove_button'), look: 'bark' })}</section>` : ''}
      ${version ? html`<section id="record"><h2>${t('entry_form_title')}</h2>${form({
        action: `/agreements/${id}/payments`,
        button: t('entry_button'),
        fields: entryFields(version, correcting ? {} : values),
      })}</section>` : html`<p>${say(t, 'entry_needs_in_force')}</p>`}`,
  });
}
