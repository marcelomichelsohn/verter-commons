// Results: the month's report on an agreement with a revenue share. Either of the two
// sends it; sending the same month again replaces it. The share each month comes to is
// shown on the agreement's page (src/agreements/reports.js).
import { words } from '../commons.js';
import { notFound, redirect } from '../pages/layout.js';
import { readForm } from '../pages/form.js';
import { parseMoney, parseSignedMoney, parseMonth, today } from '../pages/format.js';
import { forParty } from '../agreements/read.js';
import { agreementPage } from '../agreements/page.js';
import { REPORT_FIGURES } from '../agreements/reports.js';
import { hasRevenueShare } from '../money/paid-and-owed.js';

const t = words('results');

async function sendReport(ctx, opened) {
  const values = await readForm(ctx.request);
  const refuse = (key, vars, status = 400) => agreementPage(ctx, opened, { error: t(key, vars), reportValues: values, status });
  if (!opened.inForce || !hasRevenueShare(opened.inForce)) return refuse('report_needs_share', {}, 409);

  const period = parseMonth(values.period);
  if (!period) return refuse('error_month');
  if (period > today(ctx.env).slice(0, 7)) return refuse('error_month_future');

  const figures = {};
  for (const k of REPORT_FIGURES) {
    // Net profit can be below zero; the other figures can't.
    figures[k] = k === 'net_profit' ? parseSignedMoney(values[k]) : parseMoney(values[k]);
    if (figures[k] === null) return refuse('error_amount', { label: t(`${k}_label`) });
  }

  await ctx.db.prepare(
    `INSERT INTO report (agreement_id, period, revenue, costs, taxes, net_profit, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (agreement_id, period) DO UPDATE SET
       revenue = excluded.revenue, costs = excluded.costs, taxes = excluded.taxes,
       net_profit = excluded.net_profit, uploaded_by = excluded.uploaded_by,
       uploaded_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
  ).bind(opened.agreement.id, period, figures.revenue, figures.costs, figures.taxes, figures.net_profit, ctx.person.id).run();
  return redirect(`/agreements/${opened.agreement.id}#reports`);
}

export const routes = [
  { method: 'POST', path: '/agreements/:id/reports', handler: forParty(sendReport, notFound) },
];
