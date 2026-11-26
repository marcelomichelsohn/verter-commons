// The monthly reports on an agreement with a revenue share, and the share each month
// comes to. The arithmetic is in src/money/; this only shows it, in the words of
// commons/pages/results.md.
import { words } from '../commons.js';
import { html, say, name } from '../pages/html.js';
import { field, form } from '../pages/form.js';
import { formatMoney, formatDate, formatMonth } from '../pages/format.js';
import { hasRevenueShare, sharesByMonth } from '../money/paid-and-owed.js';

const t = words('results');

const REPORT_FIGURES = ['revenue', 'costs', 'taxes', 'net_profit'];
export { REPORT_FIGURES };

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

//   people    { [id]: person } for the two people
//   readOnly  the reports without the form (the admin's view)
export function reportsSection(ctx, opened, { reports, entries, people, values = {}, readOnly = false }) {
  const version = opened.inForce;
  if (!version || !hasRevenueShare(version)) return '';
  const env = ctx.env;
  const shares = new Map(sharesByMonth({ version, reports, entries }).map((s) => [s.period, s]));
  const list = [...reports].sort((a, b) => (a.period < b.period ? 1 : -1));
  return html`<section id="reports">
    <h2>${t('reports_title')}</h2>
    ${list.length === 0 ? html`<p>${say(t, 'reports_none')}</p>` : list.map((r) => html`<article>
      <h3>${formatMonth(r.period)}</h3>
      <p>${say(t, 'report_figures', {
        revenue: formatMoney(r.revenue, env), costs: formatMoney(r.costs, env),
        taxes: formatMoney(r.taxes, env), net_profit: formatMoney(r.net_profit, env),
      })}</p>
      <p>${shareLine(version, shares.get(r.period), env)}</p>
      <p><small>${say(t, 'report_sent_by', { name: name(people[r.uploaded_by]), date: formatDate(r.uploaded_at, env) })}</small></p>
    </article>`)}
    ${readOnly ? '' : html`<h3>${t('report_form_title')}</h3>
    <p>${say(t, 'report_intro')}</p>
    ${form({
      action: `/agreements/${opened.agreement.id}/reports`,
      button: t('report_button'),
      fields: [
        field({ name: 'period', type: 'month', label: t('report_period_label'), value: values.period, help: t('report_period_help') }),
        ...REPORT_FIGURES.map((k) => field({
          name: k, label: t(`${k}_label`), value: values[k], help: k === 'net_profit' ? t('net_profit_help') : null,
        })),
      ],
    })}`}
  </section>`;
}
