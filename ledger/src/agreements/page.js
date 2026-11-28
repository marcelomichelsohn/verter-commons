// The agreement's pages, for its two people (and, read-only, for the admin): the
// agreement itself (where it stands, what happens next, the terms, the versions), and
// its payments and units. The monthly reports are in reports.js. Built only from what
// openForParty (or openForAdmin) returned and the records read through it.
import { words, rules } from '../commons.js';
import { html, raw, say, name } from '../pages/html.js';
import { ruleText } from '../pages/rules.js';
import { page } from '../pages/layout.js';
import {
  box, button, drawer, linkTabs, linkButton, crumbs, steps, alert, pick,
} from '../pages/parts.js';
import { field, form, hidden } from '../pages/form.js';
import { formatMoney, formatDate } from '../pages/format.js';
import { rulesInForce } from '../money/rules-in-force.js';
import { paidAndOwed, hasRevenueShare, hasGoods } from '../money/paid-and-owed.js';
import {
  versionsOf, waitingVersion, entriesOf, reportsOf, liveEntries, listedUnitsOf, stateOf,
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
  // The agreement's own pages as tabs; the one you are on is open (pack tabs).
  return linkTabs(t('page_title'), links.map(([k, href, key]) => ({ href, words: say(t, key), current: k === here })));
}

// The way back up from one of the agreement's pages: Your agreements, the agreement, and
// the page you are on (here: its title, or null on the agreement's own page).
export function agreementCrumbs(opened, here = null) {
  const id = opened.agreement.id;
  const agreement = say(t, 'crumb_with', { name: name(opened.other) });
  const items = [['/agreements', say(t, 'list_title')]];
  items.push(here ? [`/agreements/${id}`, agreement] : [null, agreement]);
  if (here) items.push([null, here]);
  return crumbs(items, t('crumbs_label'));
}

// A plate of fields under its caps heading (the pack's settings block), as a <div>, so the
// <section id> around it still closes where the tests and the anchors expect.
export const formPlate = (title, body) => html`<div class="blk-plate vc-group vc-aplate">${title ? html`<h2 class="caps">${title}</h2>` : ''}${body}</div>`;

// A refusal at the top of a page (pack alert banner, error).
export const refusal = (error) => (error ? alert('error', error, '') : '');

// One choice out of a few, as the pack's radio group under a caps legend.
export function picks({ name: field, legend, options, value, id = null, help = null, error = null }) {
  return html`<fieldset class="picks"${id ? html` id="${id}"` : ''} tabindex="-1"${error ? raw(' aria-invalid="true"') : ''}><legend class="caps">${legend}</legend>${options.map((o) => pick(
    html`<input type="radio" class="k rd" name="${field}" value="${o.value}"${o.value === value ? raw(' checked') : ''} required>`, o.label,
  ))}${help ? html`<small>${help}</small>` : ''}${error ? html`<strong class="error">${error}</strong>` : ''}</fieldset>`;
}

// ---------- paid so far and still owed ----------

// An agreement signed before the money part was a rule can have none.
const noMoneyPart = (p) => p.money.part === 0 && p.money.installments.length === 0 && p.money.paid === 0;

// One figure on a plate: its label and its value, marked with data-fig so a test reads the
// number, not the sentence around it.
export const fig = (key, label, value, { lead = false } = {}) => html`<div class="vc-fig-row${lead ? ' lead' : ''}" data-fig="${key}"><dt>${label}</dt><dd>${value}</dd></div>`;

// A plate: one part of the agreement (money, revenue share, goods, fees) and its figures,
// with a line that fills as it is paid when there is a whole to fill.
export function plate(key, title, rows, done = null) {
  return html`<div class="vc-plate" data-plate="${key}">${title == null ? '' : html`<span class="caps">${title}</span>`}
    <dl>${rows}</dl>
    ${done == null ? '' : html`<i class="vc-progress" style="--t:${Math.max(0, Math.min(1, done)).toFixed(3)}" aria-hidden="true"></i>`}</div>`;
}

//   closed  the figures sit in a drawer under the heading (the agreement page, where the action is elsewhere)
export function paidSection(opened, entries, reports, env, listed = 0, { closed = false } = {}) {
  if (!opened.inForce) return html`<section id="paid"><h2>${t('paid_title')}</h2><p>${say(t, 'paid_not_in_force')}</p></section>`;
  const p = paidAndOwed({ version: opened.inForce, entries: liveEntries(entries), reports, listed });
  const m = (c) => formatMoney(c, env);
  const plates = [];
  if (!noMoneyPart(p)) {
    plates.push(plate('money', t('fig_money'), [
      fig('money.paid', t('fig_paid'), m(p.money.paid)),
      fig('money.agreed', t('fig_agreed'), m(p.money.part)),
      fig('money.left', t('fig_left'), m(p.money.left), { lead: true }),
    ], p.money.part ? p.money.paid / p.money.part : null));
  }
  if (p.share && p.share.cap != null) {
    plates.push(plate('share', t('fig_share'), [
      fig('share.paid', t('fig_paid'), m(p.share.paid)),
      fig('share.agreed', t('fig_agreed'), m(p.share.cap)),
      fig('share.left', t('fig_left'), m(p.share.left), { lead: true }),
    ], p.share.cap ? p.share.paid / p.share.cap : null));
  }
  if (p.share && p.share.cap == null) {
    plates.push(plate('share', t('fig_share'), [
      fig('share.paid', t('fig_paid'), m(p.share.paid)),
      fig('share.months', t('fig_months_counted'), t('fig_of', { part: p.share.counted, whole: p.share.months })),
      fig('share.left', t('fig_months_left'), String(p.share.left), { lead: true }),
    ], p.share.months ? p.share.counted / p.share.months : null));
  }
  if (p.goods) {
    const g = p.goods;
    plates.push(plate('goods', g.unit, [
      fig('goods.agreed', t('fig_agreed'), String(g.agreed)),
      fig('goods.used', t('fig_used'), String(g.used)),
      fig('goods.given', t('fig_given'), String(g.given)),
      fig('goods.sold', t('fig_sold'), String(g.sold)),
      fig('goods.listed', t('fig_listed'), String(g.listed)),
      fig('goods.left', t('fig_left'), String(g.left), { lead: true }),
    ], g.agreed ? (g.agreed - g.left) / g.agreed : null));
  }
  if (opened.inForce.monthly_fee != null) {
    plates.push(plate('fees', t('fig_fees'), [fig('fees.paid', t('fig_paid'), m(p.fees.paid), { lead: true })]));
  }
  const installments = p.money.installments.length && !noMoneyPart(p) ? html`<table class="tbl vc-table" data-table="installments">
      <caption class="caps">${t('installments_title')}</caption>
      <thead><tr><th scope="col">${t('installment_due_label')}</th><th scope="col" class="n">${t('installment_amount_label')}</th><th scope="col">${t('installment_status_label')}</th></tr></thead>
      <tbody>${p.money.installments.map((i) => html`<tr data-installment="${i.due}"><td>${formatDate(i.due)}</td><td class="n">${m(i.amount)}</td>
        <td><span class="vc-tag${i.covered ? ' done' : ''}">${t(i.covered ? 'installment_covered' : 'installment_open')}</span></td></tr>`)}</tbody>
    </table>` : '';
  const body = html`${noMoneyPart(p) ? html`<p>${say(t, 'paid_money_none')}</p>` : ''}
    <div class="vc-plates">${plates}</div>
    ${installments}`;
  return closed
    ? html`<section id="paid">${drawer(t('paid_title'), body)}</section>`
    : html`<section id="paid"><h2>${t('paid_title')}</h2>${body}</section>`;
}

// ---------- versions and signatures ----------

// For an agreement signed outside the system, version 1's two records are not the
// original signatures: they say the provider recorded it here and the client confirmed it.
const isOutsideRecord = (opened, version) => Boolean(opened.agreement.signed_outside_on) && version.version === 1;

// Each person's signature as a tag: mint once signed, bark while it waits.
function signatureTags(opened, version, env) {
  const outside = isOutsideRecord(opened, version);
  return [opened.provider, opened.client].map((p) => {
    const sig = version.signatures.find((s) => s.person_id === p.id);
    const isProvider = p.id === opened.provider.id;
    if (sig) {
      const key = outside ? (isProvider ? 'recorded_by' : 'confirmed_by') : 'signed_by';
      return html`<span class="vc-tag done" data-signed="${p.id}">${say(t, key, { name: name(p), date: formatDate(sig.signed_at, env) })}</span>`;
    }
    const key = outside ? (isProvider ? 'not_recorded_yet' : 'not_confirmed_yet') : 'not_signed_yet';
    return html`<span class="vc-tag" data-unsigned="${p.id}">${say(t, key, { name: name(p) })}</span>`;
  });
}

function signaturesBlock(opened, version, env) {
  const title = isOutsideRecord(opened, version) ? 'confirmations_title' : 'signatures_title';
  return html`<h3>${t(title)}</h3><div class="vc-sigs">${signatureTags(opened, version, env)}</div>`;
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
  return html`${form({
    action: `/agreements/${opened.agreement.id}/withdraw`, button: t('withdraw_button'), fields: [hidden('version_id', version.id)], look: 'bark',
  })}<p class="help-under">${say(t, 'withdraw_note')}</p>`;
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
  // A made-up agreement's dates are invented, and it follows today's rules (Marcelo, 28/11,
  // "1a"): its signing day says nothing about which rules apply, so no list comes from it.
  if (opened.provider.made_up === 1 || opened.client.made_up === 1) {
    return html`<section id="rules">${drawer(t('rules_after_title'), html`<p>${say(t, 'rules_after_made_up')}</p>`)}</section>`;
  }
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

// The next step for the person looking, by where the agreement stands, as the pack's
// alert banner: a warning when it waits on them (with the button that does it), a note
// when it waits on the other person (with the link to send). Proposing a change sits
// beside it as a lesser block.
function nextStep(ctx, opened, waiting) {
  if (!waiting) return '';
  const me = opened.me;
  const other = opened.other;
  const firstVersion = !opened.inForce;
  const change = linkButton(`/agreements/${opened.agreement.id}/change`, say(t, 'change_link'), { look: 'bark', small: true });
  let kind = 'info';
  let text;
  let act;
  if (!hasSigned(waiting, me)) {
    if (mustWaitForProvider(opened, waiting)) text = say(t, 'next_client_wait_provider', { provider: name(opened.provider) });
    else {
      kind = 'warning';
      if (!firstVersion) text = say(t, 'next_you_sign_change');
      else if (opened.role === 'provider') text = say(t, 'next_provider_sign');
      else text = say(t, 'next_client_sign', { provider: name(opened.provider) });
    }
    act = html`${signButton(opened, waiting)}${change}`;
  } else if (opened.role === 'provider' && firstVersion) {
    text = say(t, 'next_tell_client', { client: name(opened.client) });
    act = html`${linkToSend(ctx, opened)}${change}`;
  } else {
    text = say(t, 'next_waiting_for', { name: name(other) });
    act = html`${linkToSend(ctx, opened)}${change}`;
  }
  return html`<section id="next">${alert(kind, t('next_title'), text, act)}</section>`;
}

// Where the agreement stands, as the pack's steps: written, signed by both, in force.
function standing(opened, versions, env) {
  const state = stateOf(opened, versions, env);
  if (state === 'withdrawn') return '';
  const signed = Boolean(opened.inForce);
  const ended = state === 'ended';
  return steps([
    { words: t('step_written'), state: 'done' },
    { words: t('step_signed'), state: signed ? 'done' : 'cur' },
    { words: t('step_in_force'), state: ended ? 'done' : (signed ? 'cur' : '') },
  ], t('steps_label'));
}

// The paper tag on the title band: where it stands, and since when.
function slipOf(opened, versions, env) {
  const state = stateOf(opened, versions, env);
  const word = { change_waiting: 'state_in_force', waiting_outside: 'state_waiting' }[state] ?? `state_${state}`;
  const since = opened.agreement.signed_on && (state === 'in_force' || state === 'change_waiting')
    ? say(t, 'slip_since', { date: formatDate(opened.agreement.signed_on) }) : null;
  return { caps: t(word), text: since };
}

// ---------- the agreement's page ----------

//   error         a refusal to show at the top
//   readOnly      the same content with no form, button or link to the original, for the admin
//   notice        a line shown first (the admin's: this opening was recorded)
//   above         the way back up, for a read-only view (the admin's page, the look-inside list)
//   title         the page's title, if not the agreement page's own
export async function agreementPage(ctx, opened, {
  error = null, status = 200, readOnly = false, notice = null, above = null, title = t('page_title'),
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
  const changeLink = !waiting && !readOnly
    ? linkButton(`/agreements/${id}/change`, say(t, 'change_link'), { look: 'bark', small: true }) : '';

  return page(ctx, {
    title,
    status,
    above: readOnly ? (above ?? '') : agreementCrumbs(opened),
    slip: slipOf(opened, versions, env),
    body: html`${notice ? alert('info', '', notice) : ''}
      ${readOnly ? '' : pagesNav(opened, 'agreement')}
      <p>${say(t, 'page_between', { provider: name(opened.provider), client: name(opened.client) })}</p>
      ${standing(opened, versions, env)}
      ${opened.agreement.signed_outside_on ? html`<div class="vc-outside"><p>${say(t, 'outside_note', { date: formatDate(opened.agreement.signed_outside_on) })}</p>
        ${readOnly ? '' : linkButton(`/agreements/${id}/original`, say(t, 'outside_download'), { look: 'bark', small: true })}</div>` : ''}
      ${refusal(error)}
      ${versions.length === 0 ? html`<p>${say(t, 'withdrawn_note')}</p>` : ''}

      ${readOnly ? '' : nextStep(ctx, opened, waiting)}

      ${waiting ? html`<section id="waiting">
        <h2>${t('waiting_title')}</h2>
        <p>${writtenLine(waiting, people, env)}</p>
        ${inForce ? html`<p>${say(t, 'waiting_intro')}</p>${showDiff(JSON.parse(waiting.diff), env)}` : html`${waiting.diff ? showDiff(JSON.parse(waiting.diff), env) : ''}${showTerms(waiting, env)}`}
        ${signaturesBlock(opened, waiting, env)}
        ${readOnly ? '' : withdrawButton(opened, waiting)}
      </section>` : ''}
      ${paidSection(opened, entries, reports, env, listed, { closed: true })}

      <section id="in-force">
        ${inForce ? drawer(t('in_force_title'), html`<p>${writtenLine(inForce, people, env)}</p>
          ${(([summary, ...terms]) => html`${summary}${signaturesBlock(opened, inForce, env)}${terms}`)(showTerms(inForce, env))}
          ${changeLink ? html`<div class="vc-after">${changeLink}</div>` : ''}`)
          : html`<h2>${t('in_force_title')}</h2><p>${say(t, 'none_in_force')}</p>`}
      </section>

      ${rulesSection(opened)}

      <section id="history">${drawer(t('history_title'), html`
        <ul>${versions.map((v) => html`<li>${say(t, 'history_line', {
          number: v.version, name: name(people[v.written_by]), date: formatDate(v.written_at, env), status: historyStatus(opened, v, waiting),
        })}${v.diff ? showDiff(JSON.parse(v.diff), env) : ''}</li>`)}</ul>`)}
      </section>
      ${readOnly ? html`<section id="entries">${drawer(t('payments_title'), html`
        ${entries.length ? entriesTable(opened, entries, people, env, false) : html`<p>${say(t, 'entries_none')}</p>`}`)}</section>
        ${inForce && hasRevenueShare(inForce) ? html`<section id="reports">${drawer(t('reports_link'), html`
          ${reportsList(ctx, opened, { reports, entries, earlier: await earlierReportsOf(db, opened), people })}`)}</section>` : ''}` : ''}`,
  });
}

// ---------- payments and units ----------

// The line being corrected, as figures on a plate: the day, what happened, the amount or
// units, who entered it (never a sentence carrying the numbers).
function entryPlate(e, people, env) {
  return html`<div class="vc-plates one">${plate('correcting', null, [
    fig('correcting.day', t('entries_col_day'), formatDate(e.on_date)),
    fig('correcting.what', t('entries_col_what'), kindWord(e.kind)),
    fig('correcting.amount', t('entries_col_amount'), entryFigure(e, env), { lead: true }),
    fig('correcting.by', t('entries_col_by'), html`${name(people[e.entered_by])}, ${formatDate(e.entered_at, env)}`),
  ])}</div>`;
}

// Every line, oldest first; a replaced line is crossed out with who corrected it.
// What one line moved, as a figure: an amount, a number of units, or both for a sale.
function entryFigure(e, env) {
  if (e.kind === 'sale') return e.units === 1 ? t('entry_unit_one_for', { amount: formatMoney(e.amount, env) }) : t('entry_units_for', { units: e.units, amount: formatMoney(e.amount, env) });
  if (!UNIT_KINDS.has(e.kind)) return formatMoney(e.amount, env);
  return e.units === 1 ? t('entry_unit_one') : t('entry_units', { units: e.units });
}

// Every line, oldest first, as a table: the day, what happened, the amount or units, who
// entered it. A replaced line is crossed out, with who corrected or removed it.
function entryRows(opened, entries, people, env, canCorrect) {
  const byCorrected = new Map(entries.filter((e) => e.corrects_id != null).map((e) => [e.corrects_id, e]));
  const id = opened.agreement.id;
  return entries.filter((e) => e.removed !== 1).map((e) => {
    const by = byCorrected.get(e.id);
    const who = e.kind === 'sale' ? t('entry_by_marketplace') : name(people[e.entered_by]);
    const cells = html`<td>${formatDate(e.on_date)}</td><td>${kindWord(e.kind)}</td><td class="n">${entryFigure(e, env)}</td><td>${who}<br><small>${formatDate(e.entered_at, env)}</small></td>`;
    if (by) {
      return html`<tr class="replaced" data-entry="${e.id}">${raw(String(cells).replace(/<td([^>]*)>/g, '<td$1><del>').replace(/<\/td>/g, '</del></td>'))}
        <td>${say(t, by.removed === 1 ? 'entry_removed' : 'entry_corrected', { name: name(people[by.entered_by]), date: formatDate(by.entered_at, env) })}</td></tr>`;
    }
    // Only the link here: removing can't be undone, so its button lives with the line's own
    // correction (style/CONTEXT.md, the second rule).
    const tools = canCorrect && e.kind !== 'sale' ? html`<a href="/agreements/${id}/payments?correct=${e.id}#correct">${say(t, 'correct_button')}</a>` : '';
    return html`<tr data-entry="${e.id}">${cells}<td>${e.corrects_id != null ? html`<small>${say(t, 'entry_is_correction')}</small> ` : ''}${tools}</td></tr>`;
  });
}

function entriesTable(opened, entries, people, env, canCorrect) {
  const rows = entryRows(opened, entries, people, env, canCorrect);
  if (rows.length === 0) return '';
  return html`<div class="vc-scroll"><table class="tbl vc-table wide" data-table="entries"><thead><tr>
    <th scope="col">${t('entries_col_day')}</th><th scope="col">${t('entries_col_what')}</th><th scope="col" class="n">${t('entries_col_amount')}</th>
    <th scope="col">${t('entries_col_by')}</th><th scope="col"><span class="unread-words">${t('correct_button')}</span></th></tr></thead>
    <tbody>${rows}</tbody></table></div>`;
}

// A payment has an amount and no units; units used or given have units and no amount.
// The script shows only the field that fits the kind chosen; without it both show, and
// the server reads only the one that fits (readEntry).
function entryFields(version, values) {
  const isUnits = UNIT_KINDS.has(values.kind);
  const isMoney = values.kind && !isUnits;
  return [html`<div class="vc-entry">
    ${picks({
      name: 'kind', legend: t('entry_kind_label'), value: values.kind,
      options: kindsFor(version).map((k) => ({ value: k, label: kindWord(k) })),
    })}
    <div class="vc-entry-boxes">
    <span data-entry="amount"${isUnits ? html` hidden` : ''}>${field({
      name: 'amount', label: t('entry_amount_label'), value: isUnits ? '' : values.amount, help: t('entry_amount_help'), required: false, inputmode: 'decimal',
    })}</span>
    <span data-entry="units"${isMoney ? html` hidden` : ''}>${field({
      name: 'units', label: t('entry_units_label'), value: isMoney ? '' : values.units, help: t('entry_units_help'), required: false, inputmode: 'numeric',
    })}</span>
    ${field({ name: 'on_date', type: 'date', label: t('entry_date_label'), value: values.on_date })}
    </div></div>`,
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
  const lines = entriesTable(opened, entries, people, env, Boolean(version));
  const fromEntry = (e) => ({
    kind: e.kind, amount: e.amount != null ? (e.amount / 100).toFixed(2) : '', units: e.units != null ? String(e.units) : '', on_date: e.on_date,
  });
  return page(ctx, {
    title: t('payments_title'),
    status,
    above: agreementCrumbs(opened, say(t, 'payments_title')),
    // What to do now comes first (a correction being made, or a new line); then where the
    // agreement stands, in figures; the lines already recorded sit closed (style/CONTEXT.md,
    // the first law). How the page works is help under the button, not a paragraph on top.
    body: html`${pagesNav(opened, 'payments')}
      <p>${say(t, 'page_between', { provider: name(opened.provider), client: name(opened.client) })}</p>
      ${refusal(error)}
      ${version && correcting ? html`<section id="correct">${formPlate(t('correct_title'), html`
        ${entryPlate(correcting, people, env)}<p>${say(t, 'correct_intro')}</p>
        ${form({
          action: `/agreements/${id}/payments/${correcting.id}/correct`,
          button: t('correct_save_button'),
          fields: entryFields(version, Object.keys(values).length ? values : fromEntry(correcting)),
        })}
        <div class="vc-remove"><p>${say(t, 'remove_note')}</p>
        ${form({ action: `/agreements/${id}/payments/${correcting.id}/remove`, button: t('remove_button'), look: 'bark' })}</div>`)}</section>` : ''}
      ${version ? html`<section id="record">${formPlate(t('entry_form_title'), html`${form({
        action: `/agreements/${id}/payments`,
        button: t('entry_button'),
        fields: entryFields(version, correcting ? {} : values),
      })}<p class="help-under">${say(t, 'payments_help_short')}</p>${drawer(t('payments_how_title'), html`<p>${say(t, 'payments_intro')}</p>`, { level: 3 })}`)}</section>` : html`<p>${say(t, 'entry_needs_in_force')}</p>`}
      ${paidSection(opened, entries, reports, env, listed)}
      <section id="entries">
        ${!lines ? html`<p>${say(t, 'entries_none')}</p>` : drawer(t('entries_title'), lines)}
      </section>`,
  });
}
