// The agreement's page: what both people see, built only from what openForParty (or,
// read-only, openForAdmin) returned and the records read through it.
import { words, rules } from '../commons.js';
import { html, say, name } from '../pages/html.js';
import { ruleText } from '../pages/rules.js';
import { page } from '../pages/layout.js';
import { field, form, hidden } from '../pages/form.js';
import { formatMoney, formatDate, formatMoment } from '../pages/format.js';
import { rulesInForce } from '../money/rules-in-force.js';
import { paidAndOwed, hasRevenueShare, hasGoods } from '../money/paid-and-owed.js';
import {
  versionsOf, waitingVersion, entriesOf, reportsOf, openingsOf,
} from './read.js';
import { showTerms, showDiff } from './terms-form.js';
import { reportsSection } from './reports.js';

const t = words('agreements');

// ---------- entries ----------

// The kinds a person enters by hand. A 'sale' entry is written only by the marketplace.
export const HAND_KINDS = ['money installment', 'fee', 'revenue-share payment', 'unit used', 'unit given'];
export const UNIT_KINDS = new Set(['unit used', 'unit given', 'sale']);
export const kindWord = (kind) => t(`kind_${kind.replace(/[ -]/g, '_')}`);

// The kinds that fit the version in force.
export function kindsFor(version) {
  return HAND_KINDS.filter((k) => {
    if (k === 'fee') return version.monthly_fee != null;
    if (k === 'revenue-share payment') return hasRevenueShare(version);
    if (UNIT_KINDS.has(k)) return hasGoods(version);
    return true;
  });
}

function entryLine(e, people, env) {
  const vars = {
    date: formatDate(e.on_date), kind: kindWord(e.kind), name: name(people[e.entered_by]), entered: formatDate(e.entered_at, env),
  };
  return UNIT_KINDS.has(e.kind)
    ? say(t, 'entry_line_units', { ...vars, units: e.units })
    : say(t, 'entry_line_amount', { ...vars, amount: formatMoney(e.amount, env) });
}

function entriesSection(opened, entries, people, env, values, readOnly) {
  const version = readOnly ? null : opened.inForce;
  return html`<section id="entries">
    <h2>${t('entries_title')}</h2>
    ${entries.length === 0 ? html`<p>${say(t, 'entries_none')}</p>` : html`<ul>${entries.map((e) => html`<li>${entryLine(e, people, env)}</li>`)}</ul>`}
    ${version ? html`<h3>${t('entry_form_title')}</h3><p>${say(t, 'entry_intro')}</p>${form({
      action: `/agreements/${opened.agreement.id}/entries`,
      button: t('entry_button'),
      fields: [
        field({
          name: 'kind', type: 'radio', label: t('entry_kind_label'), value: values.kind,
          options: kindsFor(version).map((k) => ({ value: k, label: kindWord(k) })),
        }),
        field({ name: 'amount', label: t('entry_amount_label'), value: values.amount, help: t('entry_amount_help'), required: false }),
        field({ name: 'units', label: t('entry_units_label'), value: values.units, help: t('entry_units_help'), required: false }),
        field({ name: 'on_date', type: 'date', label: t('entry_date_label'), value: values.on_date }),
      ],
    })}` : ''}
  </section>`;
}

// ---------- paid so far and still owed ----------

// An agreement signed before the money part was a rule can have none.
const noMoneyPart = (p) => p.money.part === 0 && p.money.installments.length === 0 && p.money.paid === 0;

function paidSection(opened, entries, reports, env) {
  if (!opened.inForce) return html`<section id="paid"><h2>${t('paid_title')}</h2><p>${say(t, 'paid_not_in_force')}</p></section>`;
  const p = paidAndOwed({ version: opened.inForce, entries, reports });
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
    <p>${say(t, 'paid_fees', { paid: m(p.fees.paid) })}</p>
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

function signButton(opened, version) {
  if (version.signatures.some((s) => s.person_id === opened.me.id)) return '';
  let key = 'sign_button';
  if (isOutsideRecord(opened, version)) key = opened.role === 'provider' ? 'record_button' : 'confirm_button';
  return form({ action: `/agreements/${opened.agreement.id}/sign`, button: t(key), fields: [hidden('version_id', version.id)] });
}

function withdrawButton(opened, version) {
  if (version.written_by !== opened.me.id) return '';
  return html`<p>${say(t, 'withdraw_note')}</p>${form({
    action: `/agreements/${opened.agreement.id}/withdraw`, button: t('withdraw_button'), fields: [hidden('version_id', version.id)],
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
  return html`<section id="rules">
    <h2>${t('rules_after_title')}</h2>
    ${later.length === 0 ? html`<p>${say(t, 'rules_after_none', { date: formatDate(signedOn) })}</p>` : html`
      <p>${say(t, 'rules_after_intro', { date: formatDate(signedOn) })}</p>
      <ul>${later.map((r) => html`<li>${ruleText(r)}</li>`)}</ul>`}
  </section>`;
}

function openingsSection(openings, env) {
  return html`<section id="openings">
    <h2>${t('openings_title')}</h2>
    <p>${say(t, 'openings_intro')}</p>
    ${openings.length === 0 ? html`<p>${say(t, 'openings_none')}</p>` : html`<ul>${openings.map((o) => {
      const who = o.who_first_name == null ? t('opening_visitor_not_signed_in')
        : name({ first_name: o.who_first_name, made_up: o.who_made_up });
      const key = o.who_kind === 'admin' ? 'opening_admin' : 'opening_visitor';
      return html`<li>${say(t, key, { name: who, ...formatMoment(o.opened_at, env) })}</li>`;
    })}</ul>`}
  </section>`;
}

// ---------- the page ----------

//   error         a refusal to show at the top
//   entryValues   what was typed in the entry form, to show again
//   reportValues  what was typed in the report form, to show again
//   readOnly      the same content with no form, button or link to the original, for
//                 the admin; the openings are left out, since only the two people list them
//   notice        a line shown first (the admin's: this opening was recorded)
//   title         the page's title, if not the agreement page's own
export async function agreementPage(ctx, opened, {
  error = null, entryValues = {}, reportValues = {}, status = 200, readOnly = false, notice = null, title = t('page_title'),
} = {}) {
  const { db, env } = ctx;
  const versions = await versionsOf(db, opened);
  const waiting = waitingVersion(opened, versions);
  const entries = await entriesOf(db, opened);
  const reports = await reportsOf(db, opened);
  const openings = readOnly ? null : await openingsOf(db, opened, ctx.person);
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
      ${paidSection(opened, entries, reports, env)}

      <section id="in-force">
        <h2>${t('in_force_title')}</h2>
        ${inForce ? html`<p>${writtenLine(inForce, people, env)}</p>
          ${signaturesBlock(opened, inForce, env)}
          ${showTerms(inForce, env)}
          ${!waiting && !readOnly ? html`<p><a href="/agreements/${id}/change">${say(t, 'change_link')}</a></p>` : ''}`
          : html`<p>${say(t, 'none_in_force')}</p>`}
      </section>

      ${rulesSection(opened)}

      ${waiting ? html`<section id="waiting">
        <h2>${t('waiting_title')}</h2>
        <p>${writtenLine(waiting, people, env)}</p>
        ${inForce ? html`<p>${say(t, 'waiting_intro')}</p>${showDiff(JSON.parse(waiting.diff), env)}` : showTerms(waiting, env)}
        ${signaturesBlock(opened, waiting, env)}
        ${readOnly ? '' : signButton(opened, waiting)}
        ${readOnly ? '' : withdrawButton(opened, waiting)}
      </section>` : ''}

      <section id="history">
        <h2>${t('history_title')}</h2>
        <ul>${versions.map((v) => html`<li>${say(t, 'history_line', {
          number: v.version, name: name(people[v.written_by]), date: formatDate(v.written_at, env), status: historyStatus(opened, v, waiting),
        })}${v.diff ? showDiff(JSON.parse(v.diff), env) : ''}</li>`)}</ul>
      </section>

      ${entriesSection(opened, entries, people, env, entryValues, readOnly)}
      ${reportsSection(ctx, opened, { reports, entries, people, values: reportValues, readOnly })}
      ${readOnly ? '' : openingsSection(openings, env)}`,
  });
}
