// The monthly reports on an agreement with a revenue share, and the share each month
// comes to. The arithmetic is in src/money/; this only shows it, in the words of
// commons/pages/results.md. Only the person the agreement names sends the report (the
// client, or the provider who keeps the client's books); both read it.
import { words } from '../commons.js';
import { html, say, name } from '../pages/html.js';
import { page } from '../pages/layout.js';
import { field, form } from '../pages/form.js';
import { formatMoney, formatDate, formatMonth } from '../pages/format.js';
import { hasRevenueShare, sharesByMonth } from '../money/paid-and-owed.js';
import { entriesOf, reportsOf, earlierReportsOf, liveEntries } from './read.js';
import {
  pagesNav, plate, fig, drawer, agreementCrumbs, formPlate, refusal,
} from './page.js';

const t = words('results');
const ta = words('agreements');

// The column a report's one figure goes in: the one the agreement's share is calculated on.
export const figureColumn = (version) => ((version.share_counted_on ?? 'revenue') === 'net profit' ? 'net_profit' : 'revenue');

// Who sends the report on this version: 'provider' or 'client'. An agreement signed
// before the line existed has no answer, and then either of the two can.
export const reportSender = (version) => (version.report_by === 'the provider' ? 'provider'
  : version.report_by === 'the client' ? 'client' : null);

export const canSendReport = (opened) => {
  const by = reportSender(opened.inForce);
  return by === null || by === opened.role;
};

// One month's share as figures on a plate: what was reported, the baseline, the share and
// when it is due. Why nothing is due, when nothing is, is a short note under them.
function sharePlate(version, s, period, env, sentBy) {
  const k = (part) => `report.${period}.${part}`;
  const m = (c) => formatMoney(c, env);
  const counted = version.share_counted_on ?? 'revenue';
  const rows = [
    fig(k('figure'), counted.charAt(0).toUpperCase() + counted.slice(1), m(s.figure)),
    fig(k('baseline'), t('fig_baseline'), m(s.baseline)),
  ];
  let why = '';
  if (!s.above) why = say(t, 'report_nothing_due_baseline');
  else if (s.share === 0) why = say(t, 'report_nothing_due_done');
  else {
    rows.push(fig(k('share'), t('fig_share_due', { percent: version.share_percent }), m(s.share), { lead: true }));
    rows.push(fig(k('due'), t('fig_due_by'), s.due == null ? t('fig_no_due_day') : formatDate(s.due, env)));
  }
  return html`<div class="vc-plate" data-plate="${k('plate')}"><span class="caps">${formatMonth(period)}</span>
    <dl>${rows}</dl>${why ? html`<p class="plate-note">${why}</p>` : ''}<p class="plate-note">${sentBy}</p></div>`;
}

// The report's figure, in the words of the agreement ("revenue" or "net profit").
const figureOf = (version, r, env) => {
  const column = figureColumn(version);
  return { counted_on: version.share_counted_on ?? 'revenue', figure: r[column] == null ? '' : formatMoney(r[column], env) };
};

// The reports, newest first, each with its share and the figures it replaced.
export function reportsList(ctx, opened, { reports, entries, earlier, people }) {
  const version = opened.inForce;
  const env = ctx.env;
  const shares = new Map(sharesByMonth({ version, reports, entries: liveEntries(entries) }).map((s) => [s.period, s]));
  const list = [...reports].sort((a, b) => (a.period < b.period ? 1 : -1));
  if (list.length === 0) return html`<p>${say(t, 'reports_none')}</p>`;
  // The newest month open; the months before it closed under their own heading.
  const plates = list.map((r) => html`<div class="vc-report">${sharePlate(version, shares.get(r.period), r.period, env,
    say(t, 'report_sent_by', { name: name(people[r.uploaded_by]), date: formatDate(r.uploaded_at, env) }))}
    ${(earlier[r.id] ?? []).map((e) => html`<p class="plate-note"><del>${say(t, 'report_earlier', {
      ...figureOf(version, e, env), name: name(people[e.uploaded_by]), date: formatDate(e.uploaded_at, env),
    })}</del></p>`)}</div>`);
  return html`<div class="vc-plates one">${plates[0]}</div>
    ${plates.length > 1 ? drawer(t('reports_earlier_title'), html`<div class="vc-plates">${plates.slice(1)}</div>`, { level: 3 }) : ''}
    <p class="help-under">${say(t, 'report_pay_more')}</p>`;
}

export async function reportsPage(ctx, opened, { error = null, values = {}, status = 200 } = {}) {
  const version = opened.inForce;
  const people = { [opened.provider.id]: opened.provider, [opened.client.id]: opened.client };
  if (!version || !hasRevenueShare(version)) {
    return page(ctx, {
      title: t('reports_title'), status, above: agreementCrumbs(opened, say(t, 'reports_title')), body: html`${pagesNav(opened, 'reports')}<p>${say(t, 'report_needs_share')}</p>`,
    });
  }
  const reports = await reportsOf(ctx.db, opened);
  const entries = await entriesOf(ctx.db, opened);
  const earlier = await earlierReportsOf(ctx.db, opened);
  const by = reportSender(version);
  const vars = { provider: name(opened.provider), client: name(opened.client), day: version.report_day ?? '' };
  const sender = by === 'provider' ? opened.provider : opened.client;
  const reader = by === 'provider' ? opened.client : opened.provider;
  // Who sends the report and by when, as figures rather than a sentence.
  const intro = by ? plate('report', t('fig_report_title'), [
    fig('report.by', t('fig_report_by'), name(sender)),
    fig('report.reads', t('fig_report_reads'), name(reader)),
    fig('report.day', t('fig_report_day'), t('fig_report_day_value', { day: vars.day })),
  ]) : '';
  return page(ctx, {
    title: t('reports_title'),
    status,
    above: agreementCrumbs(opened, say(t, 'reports_title')),
    body: html`${pagesNav(opened, 'reports')}
      <p>${say(ta, 'page_between', { provider: name(opened.provider), client: name(opened.client) })}</p>
      ${refusal(error)}
      ${intro ? html`<div class="vc-plates one">${intro}</div>` : ''}
      <section id="reports">${reportsList(ctx, opened, { reports, entries, earlier, people })}</section>
      ${canSendReport(opened) ? html`<section id="send">${formPlate(t('report_form_title'), html`
        ${form({
          action: `/agreements/${opened.agreement.id}/reports`,
          button: t('report_button'),
          fields: [html`<div class="vc-pair">
            ${field({ name: 'period', type: 'month', label: t('report_period_label'), value: values.period, help: t('report_period_help') })}
            ${field({
              name: 'figure', label: t(`${figureColumn(version)}_label`), value: values.figure,
              help: `${t('report_figure_help', { counted_on: version.share_counted_on ?? 'revenue' })}${figureColumn(version) === 'net_profit' ? ` ${t('report_loss_help')}` : ''}`,
              inputmode: 'decimal',
            })}</div>`],
        })}<p class="help-under">${say(t, 'report_again_note')}</p>`)}</section>` : html`<p>${say(t, 'report_not_yours', { name: name(sender) })}</p>`}`,
  });
}
