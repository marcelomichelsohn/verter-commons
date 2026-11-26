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
import { pagesNav } from './page.js';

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

function shareLine(version, s, env) {
  const vars = {
    counted_on: version.share_counted_on,
    figure: formatMoney(s.figure, env),
    baseline: formatMoney(s.baseline, env),
  };
  if (!s.above) return say(t, 'report_nothing_due_baseline', vars);
  if (s.share === 0) return say(t, 'report_nothing_due_done', vars);
  if (s.due == null) {
    return say(t, 'report_share_no_due_day', { ...vars, percent: version.share_percent, share: formatMoney(s.share, env) });
  }
  return say(t, 'report_share', {
    ...vars, percent: version.share_percent, share: formatMoney(s.share, env), due: formatDate(s.due, env),
  });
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
  return list.map((r) => html`<article>
    <h3>${formatMonth(r.period)}</h3>
    <p>${shareLine(version, shares.get(r.period), env)}</p>
    <p><small>${say(t, 'report_sent_by', { name: name(people[r.uploaded_by]), date: formatDate(r.uploaded_at, env) })}</small></p>
    ${(earlier[r.id] ?? []).map((e) => html`<p><small><del>${say(t, 'report_earlier', {
      ...figureOf(version, e, env), name: name(people[e.uploaded_by]), date: formatDate(e.uploaded_at, env),
    })}</del></small></p>`)}
  </article>`);
}

export async function reportsPage(ctx, opened, { error = null, values = {}, status = 200 } = {}) {
  const version = opened.inForce;
  const people = { [opened.provider.id]: opened.provider, [opened.client.id]: opened.client };
  if (!version || !hasRevenueShare(version)) {
    return page(ctx, {
      title: t('reports_title'), status, body: html`${pagesNav(opened, 'reports')}<p>${say(t, 'report_needs_share')}</p>`,
    });
  }
  const reports = await reportsOf(ctx.db, opened);
  const entries = await entriesOf(ctx.db, opened);
  const earlier = await earlierReportsOf(ctx.db, opened);
  const by = reportSender(version);
  const vars = { provider: name(opened.provider), client: name(opened.client), day: version.report_day ?? '' };
  const intro = by === 'provider' ? say(t, 'report_intro_provider', vars) : by === 'client' ? say(t, 'report_intro_client', vars) : '';
  const sender = by === 'provider' ? opened.provider : opened.client;
  return page(ctx, {
    title: t('reports_title'),
    status,
    body: html`<p>${say(ta, 'page_between', { provider: name(opened.provider), client: name(opened.client) })}</p>
      ${pagesNav(opened, 'reports')}
      ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
      ${intro ? html`<p>${intro}</p>` : ''}
      <section id="reports">${reportsList(ctx, opened, { reports, entries, earlier, people })}</section>
      ${canSendReport(opened) ? html`<section id="send"><h2>${t('report_form_title')}</h2>
        <p>${say(t, 'report_again_note')}</p>
        ${form({
          action: `/agreements/${opened.agreement.id}/reports`,
          button: t('report_button'),
          fields: [
            field({ name: 'period', type: 'month', label: t('report_period_label'), value: values.period, help: t('report_period_help') }),
            field({
              name: 'figure', label: t(`${figureColumn(version)}_label`), value: values.figure,
              help: `${t('report_figure_help', { counted_on: version.share_counted_on ?? 'revenue' })}${figureColumn(version) === 'net_profit' ? ` ${t('report_loss_help')}` : ''}`,
              inputmode: 'decimal',
            }),
          ],
        })}</section>` : html`<p>${say(t, 'report_not_yours', { name: name(sender) })}</p>`}`,
  });
}
