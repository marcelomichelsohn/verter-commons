// The admin's page: every agreement in the ledger without anything from inside it, and
// opening one. Only a person with is_admin = 1 gets past isAdmin; anyone else, signed in
// or not, gets the not-found page, so the page doesn't say it exists.
// Opening is a POST, never a GET, so a reload or a link can't open an agreement by
// accident. It goes through openForAdmin, which writes the opening before it reads
// anything, and every POST is a new opening.
import { words } from '../commons.js';
import { html, say, name } from '../pages/html.js';
import { page, redirect, notFound } from '../pages/layout.js';
import { form } from '../pages/form.js';
import { alert, crumbs, linkButton } from '../pages/parts.js';
import { formatDate, formatMoment, today } from '../pages/format.js';
import { openForAdmin } from '../agreements/read.js';
import { agreementPage } from '../agreements/page.js';
import { listAllOpenings } from '../guards/index.js';

const t = words('admin');

const isAdmin = (ctx) => ctx.person?.is_admin === 1;
const adminOnly = (handler) => (ctx) => (isAdmin(ctx) ? handler(ctx) : notFound(ctx));

// One row per agreement: the two first names, the day it was signed, and whether it is
// in force (the latest version both signed, not past its end date). The end date stays
// inside the query: only the yes or no leaves it.
const LIST_SQL = `
  WITH signed AS (
    SELECT v.agreement_id, v.version, v.end_date
      FROM agreement_version v JOIN agreement a ON a.id = v.agreement_id
     WHERE EXISTS (SELECT 1 FROM signature s WHERE s.version_id = v.id AND s.person_id = a.provider_id)
       AND EXISTS (SELECT 1 FROM signature s WHERE s.version_id = v.id AND s.person_id = a.client_id)
  ),
  latest AS (
    SELECT s.agreement_id, s.end_date FROM signed s
     WHERE s.version = (SELECT MAX(version) FROM signed x WHERE x.agreement_id = s.agreement_id)
  )
  SELECT a.id, a.signed_on, a.provider_id, a.client_id,
         p.first_name AS provider_first_name, p.made_up AS provider_made_up,
         c.first_name AS client_first_name, c.made_up AS client_made_up,
         (l.agreement_id IS NOT NULL AND (l.end_date IS NULL OR l.end_date >= ?1)) AS in_force
    FROM agreement a
    JOIN person p ON p.id = a.provider_id
    JOIN person c ON c.id = a.client_id
    LEFT JOIN latest l ON l.agreement_id = a.id
   ORDER BY a.id DESC`;

const person = (first, madeUp) => name({ first_name: first, made_up: madeUp });

// One row per agreement: who it is between, whether it is in force, the day it was signed,
// and the block that opens it. On a phone each row stacks, each cell under its column's name.
function agreementRow(ctx, row) {
  const own = row.provider_id === ctx.person.id || row.client_id === ctx.person.id;
  // The admin's own agreement: their normal page, where nothing is recorded.
  const act = own
    ? html`${linkButton(`/agreements/${row.id}`, say(t, 'your_own_link'), { look: 'bark', small: true })}<small>${say(t, 'your_own')}</small>`
    : form({ action: `/admin/agreements/${row.id}/open`, button: t('open_button'), look: 'bark' });
  return html`<tr data-agreement="${row.id}"><td data-label="${t('col_provider')}" data-cell="provider">${person(row.provider_first_name, row.provider_made_up)}</td>
    <td data-label="${t('col_client')}" data-cell="client">${person(row.client_first_name, row.client_made_up)}</td>
    <td data-label="${t('col_state')}" data-cell="state"><span class="vc-tag${row.in_force ? ' done' : ''}">${say(t, row.in_force ? 'in_force_yes' : 'in_force_no')}</span></td>
    <td data-label="${t('col_signed')}" data-cell="signed">${row.signed_on ? formatDate(row.signed_on) : say(t, 'not_signed')}</td>
    <td data-cell="open">${act}</td></tr>`;
}

function agreementsTable(ctx, rows) {
  return html`<div class="vc-scroll"><table class="tbl vc-table wide stack vc-admin-table" data-table="agreements">
    <thead><tr><th scope="col">${t('col_provider')}</th><th scope="col">${t('col_client')}</th><th scope="col">${t('col_state')}</th>
    <th scope="col">${t('col_signed')}</th><th scope="col"><span class="unread-words">${t('open_button')}</span></th></tr></thead>
    <tbody>${rows.map((r) => agreementRow(ctx, r))}</tbody></table></div>`;
}

// The openings recorded, newest first: whose agreement, who opened it and when.
function openingsSection(ctx, openings) {
  return html`<section id="openings"><h2>${t('openings_title')}</h2>
    ${openings.length === 0 ? html`<p>${say(t, 'openings_none')}</p>` : html`<div class="vc-scroll"><table class="tbl vc-table wide stack" data-table="openings">
      <thead><tr><th scope="col">${t('openings_col_agreement')}</th><th scope="col">${t('openings_col_who')}</th><th scope="col">${t('openings_col_when')}</th></tr></thead>
      <tbody>${openings.map((o) => html`<tr data-opening><td data-label="${t('openings_col_agreement')}" data-cell="agreement">${say(t, 'between', {
        provider: person(o.provider_first_name, o.provider_made_up), client: person(o.client_first_name, o.client_made_up),
      })}</td><td data-label="${t('openings_col_who')}" data-cell="who">${o.who_first_name == null ? say(t, 'opening_by_visitor') : person(o.who_first_name, o.who_made_up)}</td>
      <td data-label="${t('openings_col_when')}" data-cell="when">${say(t, 'opening_when', formatMoment(o.opened_at, ctx.env))}</td></tr>`)}</tbody></table></div>`}</section>`;
}

async function list(ctx) {
  const { results } = await ctx.db.prepare(LIST_SQL).bind(today(ctx.env)).all();
  const openings = await listAllOpenings(ctx.db, { personId: ctx.person.id });
  return page(ctx, {
    title: t('title'),
    body: html`<p>${say(t, 'intro')}</p>
      ${alert('warning', '', say(t, 'opening_note'))}
      <section id="agreements">${results.length === 0 ? html`<p>${say(t, 'list_none')}</p>` : agreementsTable(ctx, results)}</section>
      ${openingsSection(ctx, openings)}`,
  });
}

async function open(ctx) {
  // The admin's own agreement isn't opened as the admin: it is theirs to read.
  const id = /^[1-9]\d{0,15}$/.test(ctx.params.id) ? Number(ctx.params.id) : null;
  if (id === null) return notFound(ctx);
  const own = await ctx.db.prepare('SELECT id FROM agreement WHERE id = ?1 AND (provider_id = ?2 OR client_id = ?2)')
    .bind(id, ctx.person.id).first();
  if (own) return redirect(`/agreements/${own.id}`);

  const opened = await openForAdmin(ctx, id);
  if (!opened) return notFound(ctx);
  const opening = await ctx.db.prepare('SELECT opened_at FROM opening WHERE id = ?').bind(opened.openingId).first();
  const pair = say(t, 'between', { provider: name(opened.provider), client: name(opened.client) });
  return agreementPage(ctx, opened, {
    readOnly: true,
    title: t('opened_title'),
    above: crumbs([['/admin', say(t, 'title')], [null, pair]], t('crumbs_label')),
    notice: say(t, 'opened_notice', formatMoment(opening.opened_at, ctx.env)),
  });
}

// Not marked signedIn: someone who is not signed in gets the not-found page too, rather
// than a redirect to sign in that would tell them the page exists.
export const routes = [
  { method: 'GET', path: '/admin', handler: adminOnly(list) },
  { method: 'POST', path: '/admin/agreements/:id/open', handler: adminOnly(open) },
];
