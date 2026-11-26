// Results: the month's report on an agreement with a revenue share, on its own page. It
// has one figure, the one the share is calculated on (revenue or net profit).
// Only the person the agreement names sends it; a month sent again keeps the earlier
// figures (report_earlier). The share each month comes to is shown with each report
// (src/agreements/reports.js).
import { words } from '../commons.js';
import { notFound, redirect } from '../pages/layout.js';
import { readForm } from '../pages/form.js';
import { parseMoney, parseSignedMoney, parseMonth, formatMonth, today } from '../pages/format.js';
import { forParty } from '../agreements/read.js';
import { reportsPage, canSendReport, figureColumn } from '../agreements/reports.js';
import { hasRevenueShare } from '../money/paid-and-owed.js';

// The day the rule on the first month came into force (commons/rules/hard-lines.md).
const FIRST_FULL_MONTH_SINCE = '2026-11-26';

// The first month a report counts for: 'YYYY-MM', or '' when not signed yet.
export function firstShareMonth(signedOn) {
  if (!signedOn) return '';
  const month = signedOn.slice(0, 7);
  if (signedOn < FIRST_FULL_MONTH_SINCE) return month;
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

const t = words('results');

async function sendReport(ctx, opened) {
  const values = await readForm(ctx.request);
  const refuse = (key, vars, status = 400) => reportsPage(ctx, opened, { error: t(key, vars), values, status });
  if (!opened.inForce || !hasRevenueShare(opened.inForce)) return refuse('report_needs_share', {}, 409);
  if (!canSendReport(opened)) return refuse('report_not_yours', { name: opened.other.first_name }, 403);

  const period = parseMonth(values.period);
  if (!period) return refuse('error_month');
  // A month's report comes once the month is over.
  if (period >= today(ctx.env).slice(0, 7)) return refuse('error_month_future');
  // The share counts from the first full month after signing (hard-lines.md, 26/11/2026);
  // an agreement signed before that rule counts from the month it was signed.
  const firstMonth = firstShareMonth(opened.agreement.signed_on);
  if (firstMonth && period < firstMonth) return refuse('error_month_before', { month: formatMonth(firstMonth) });

  // One figure: the one the share is calculated on. Net profit can be below zero.
  const column = figureColumn(opened.inForce);
  const figure = column === 'net_profit' ? parseSignedMoney(values.figure) : parseMoney(values.figure);
  if (figure === null) return refuse('error_amount', { label: t(`${column}_label`) });
  const figures = { revenue: null, costs: null, taxes: null, net_profit: null, [column]: figure };

  const id = opened.agreement.id;
  const earlier = await ctx.db.prepare('SELECT * FROM report WHERE agreement_id = ? AND period = ?').bind(id, period).first();
  const write = ctx.db.prepare(
    `INSERT INTO report (agreement_id, period, revenue, costs, taxes, net_profit, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (agreement_id, period) DO UPDATE SET
       revenue = excluded.revenue, costs = excluded.costs, taxes = excluded.taxes,
       net_profit = excluded.net_profit, uploaded_by = excluded.uploaded_by,
       uploaded_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  ).bind(id, period, figures.revenue, figures.costs, figures.taxes, figures.net_profit, ctx.person.id);
  // The earlier figures are kept first, in the same batch, so nothing is lost.
  const keep = earlier ? [ctx.db.prepare(
    `INSERT INTO report_earlier (report_id, revenue, costs, taxes, net_profit, uploaded_by, uploaded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).bind(earlier.id, earlier.revenue, earlier.costs, earlier.taxes, earlier.net_profit, earlier.uploaded_by, earlier.uploaded_at)] : [];
  await ctx.db.batch([...keep, write]);
  return redirect(`/agreements/${id}/reports#reports`);
}

export const routes = [
  { method: 'GET', path: '/agreements/:id/reports', handler: forParty((ctx, opened) => reportsPage(ctx, opened), notFound) },
  { method: 'POST', path: '/agreements/:id/reports', handler: forParty(sendReport, notFound) },
];
