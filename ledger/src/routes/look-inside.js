// Look inside as a made-up person (D12): anyone, signed in or not, reads an agreement
// between two made-up people, read only. The list shows only first names and the day it
// was signed. Opening one is a POST, never a GET, so a link or a reload can't open it by
// accident; it goes through openAgreement as a 'look-inside visitor', which refuses any
// agreement with a real person in it and writes the opening before it reads anything.
import { words } from '../commons.js';
import { html, say, name } from '../pages/html.js';
import { page, notFound } from '../pages/layout.js';
import { form } from '../pages/form.js';
import { empty } from '../pages/parts.js';
import { formatDate, formatMoment } from '../pages/format.js';
import { openAgreement, GuardError } from '../guards/index.js';
import { findById } from '../accounts/people.js';
import { agreementPage } from '../agreements/page.js';

const t = words('look-inside');

// Only agreements whose two people are both made up.
const LIST_SQL = `
  SELECT a.id, a.signed_on,
         p.first_name AS provider_first_name, c.first_name AS client_first_name
    FROM agreement a
    JOIN person p ON p.id = a.provider_id
    JOIN person c ON c.id = a.client_id
   WHERE p.made_up = 1 AND c.made_up = 1
   ORDER BY a.signed_on IS NULL, a.signed_on, a.id`;

async function list(ctx) {
  const { results } = await ctx.db.prepare(LIST_SQL).all();
  const line = (r) => {
    const vars = {
      provider: name({ first_name: r.provider_first_name, made_up: 1 }),
      client: name({ first_name: r.client_first_name, made_up: 1 }),
    };
    return html`<li>${r.signed_on ? say(t, 'line_signed', { ...vars, date: formatDate(r.signed_on) }) : say(t, 'line_not_signed', vars)}
      ${form({ action: `/look-inside/${r.id}`, button: t('open_button'), look: 'bark' })}</li>`;
  };
  return page(ctx, {
    title: t('title'),
    body: html`<p>${say(t, 'intro')}</p><p>${say(t, 'recorded_note')}</p>
      ${results.length === 0 ? empty(t('none_title'), t('none_text')) : html`<ul class="vc-list">${results.map(line)}</ul>`}`,
  });
}

async function open(ctx) {
  const id = /^[1-9]\d{0,15}$/.test(ctx.params.id) ? Number(ctx.params.id) : null;
  if (id === null) return notFound(ctx);
  let opened;
  try {
    opened = await openAgreement(ctx.db, { personId: ctx.person?.id ?? null, agreementId: id, whoKind: 'look-inside visitor' });
  } catch (e) {
    // An agreement with a real person in it, or none at all: the same not-found page.
    if (e instanceof GuardError) return notFound(ctx);
    throw e;
  }
  const opening = await ctx.db.prepare('SELECT opened_at FROM opening WHERE id = ?').bind(opened.openingId).first();
  const view = {
    agreement: opened.agreement,
    inForce: opened.version,
    provider: await findById(ctx.db, opened.agreement.provider_id),
    client: await findById(ctx.db, opened.agreement.client_id),
    role: null,
    me: null,
    other: null,
    openingId: opened.openingId,
  };
  return agreementPage(ctx, view, {
    readOnly: true,
    title: t('opened_title'),
    notice: html`${say(t, 'opened_notice', formatMoment(opening.opened_at, ctx.env))}
      <a href="/look-inside">${say(t, 'back_link')}</a>`,
  });
}

export const routes = [
  { method: 'GET', path: '/look-inside', handler: list },
  { method: 'POST', path: '/look-inside/:id', handler: open },
];
