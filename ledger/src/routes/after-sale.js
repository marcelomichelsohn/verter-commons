// After a sale: the messages between the buyer and the seller and between the seller
// and the client who delivers; the client's list of what to deliver; the seller's
// sales; and impressions, with their one reply and the admin's removal of abusive ones.
import { words } from '../commons.js';
import { html, say, name } from '../pages/html.js';
import {
  button, drawer, empty, crumbs,
} from '../pages/parts.js';
import { marketTabs, note, group } from '../marketplace/page-parts.js';
import { page, redirect, notFound } from '../pages/layout.js';
import { field, readForm } from '../pages/form.js';
import { formatMoney, formatDate } from '../pages/format.js';
import { findById, normalizeEmail } from '../accounts/people.js';
import { personNameText } from '../guards/index.js';
import { inMarketplace, idFrom } from '../marketplace/listings.js';
import { mailIsSetUp, sendMail, MailError } from '../mail.js';

const t = words('marketplace');
const common = words('common');
const TEXT_MAX = 1000;

// A sale with everything around it, or null.
export async function findSale(db, idText) {
  const id = idFrom(idText);
  if (id === null) return null;
  const sale = await db.prepare(
    `SELECT s.*, l.description, l.seller_id, l.agreement_id, a.client_id, v.code, v.redeemed_at
       FROM sale s JOIN listing l ON l.id = s.listing_id JOIN agreement a ON a.id = l.agreement_id
       JOIN voucher v ON v.sale_id = s.id WHERE s.id = ?`,
  ).bind(id).first();
  if (!sale) return null;
  return {
    sale,
    buyer: await findById(db, sale.buyer_id),
    seller: await findById(db, sale.seller_id),
    client: await findById(db, sale.client_id),
  };
}

// ---------- messages ----------

// Who a person can write to about a sale: the buyer and the seller write to each other,
// and so do the seller and the client who delivers. The buyer and the client don't:
// the seller arranges the delivery.
function counterparts(found, personId) {
  const { buyer, seller, client } = found;
  if (personId === buyer.id) return [seller];
  if (personId === seller.id) return buyer.id === client.id ? [buyer] : [buyer, client];
  if (personId === client.id) return [seller];
  return [];
}

export const messageForm = (saleId, to, { label, error = null } = {}) => html`
  <form method="post" action="/sales/${saleId}/messages">
    ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
    <input type="hidden" name="to" value="${to.id}">
    <p>${field({ name: 'text', type: 'textarea', label: label ?? t('message_label') })}</p>
    <div class="actions">${button(t('message_button'))}</div>
  </form>`;

async function sendMessage(ctx) {
  const found = await findSale(ctx.db, ctx.params.sale);
  const values = await readForm(ctx.request);
  const to = found ? counterparts(found, ctx.person.id).find((p) => String(p.id) === values.to) : null;
  if (!to) return notFound(ctx);
  const text = (values.text ?? '').slice(0, TEXT_MAX);
  if (!text) return messagesPage(ctx, { error: t('error_message_empty'), status: 400 });
  await ctx.db.prepare("INSERT INTO message (to_id, from_id, about, about_sale_id, text) VALUES (?, ?, 'sale', ?, ?)")
    .bind(to.id, ctx.person.id, found.sale.id, text).run();
  // The email says only that a message is waiting: what was written stays in the system.
  if (mailIsSetUp(ctx.env)) {
    try {
      await sendMail(ctx.env, {
        to: to.email,
        subject: t('message_email_subject'),
        text: t('message_email', { name: personNameText(ctx.person), link: `${ctx.url.origin}/messages` }),
      });
    } catch (e) { if (!(e instanceof MailError)) throw e; }
  }
  return redirect(`/messages#sale-${found.sale.id}-${to.id}`);
}

async function messagesPage(ctx, { error = null, status = 200 } = {}) {
  const me = ctx.person.id;
  const { results } = await ctx.db.prepare(
    'SELECT * FROM message WHERE to_id = ?1 OR from_id = ?1 ORDER BY sent_at, id',
  ).bind(me).all();
  await ctx.db.prepare("UPDATE message SET read_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE to_id = ? AND read_at IS NULL").bind(me).run();
  // They are being read now, so the mark in the menu goes.
  ctx.unread = 0;
  // An address of this site inside a message becomes a link. Any other address stays
  // plain text: a message never sends anyone off this site with one click.
  const own = `${ctx.url.origin}/`;
  const withLinks = (text) => String(text).split(/(https?:\/\/[^\s<>"']+)/).map((part) => (part.startsWith(own) ? html`<a href="${part}">${part}</a>` : part));

  // One thread per sale and person; what the system sent sits in the thread with the seller.
  const people = new Map();
  const person = async (id) => { if (!people.has(id)) people.set(id, await findById(ctx.db, id)); return people.get(id); };
  const threads = new Map();
  const loose = [];
  for (const m of results) {
    const found = m.about_sale_id ? await findSale(ctx.db, m.about_sale_id) : null;
    if (!found) { loose.push(m); continue; }
    const others = counterparts(found, me);
    const otherId = m.from_id === me ? m.to_id : (m.from_id ?? (others[0]?.id ?? null));
    const other = others.find((p) => p.id === otherId) ?? others[0];
    if (!other) { loose.push(m); continue; }
    const key = `${found.sale.id}-${other.id}`;
    if (!threads.has(key)) threads.set(key, { found, other, messages: [] });
    threads.get(key).messages.push(m);
  }
  // Each message a dated note: who wrote it and when on a caps line, the words under it.
  const line = async (m) => note({
    head: html`${m.from_id == null ? say(t, 'message_from_system') : (m.from_id === me ? say(t, 'message_from_you') : say(t, 'message_from', { name: name(await person(m.from_id)) }))} · ${formatDate(m.sent_at, ctx.env)}`,
    text: withLinks(m.text),
    mine: m.from_id === me,
  });
  const blocks = [];
  for (const [key, th] of [...threads].reverse()) {
    blocks.push(html`<section id="sale-${key}" class="vc-thread">
      <h2>${say(t, 'thread_title', { units: th.found.sale.units, description: th.found.sale.description, name: name(th.other) })}</h2>
      <ol class="vc-notes">${await Promise.all(th.messages.map(line))}</ol>
      ${group(null, messageForm(th.found.sale.id, th.other))}</section>`);
  }
  return page(ctx, {
    title: t('messages_title'),
    status,
    body: html`${error ? html`<p class="error" role="alert">${error}</p>` : ''}
      ${results.length === 0 ? empty(say(t, 'messages_none'), '') : ''}
      ${blocks}
      ${loose.length ? html`<section id="other" class="vc-thread"><ol class="vc-notes">${await Promise.all(loose.map(line))}</ol></section>` : ''}`,
  });
}

// ---------- the seller's sales ----------

// One row per sale: what, how many, to whom, for how much, when, delivered or not, and
// the messages with the buyer. Under the table, the impression of each buyer, closed.
async function salesPage(ctx) {
  const { results } = await ctx.db.prepare(
    `SELECT s.id FROM sale s JOIN listing l ON l.id = s.listing_id WHERE l.seller_id = ? ORDER BY s.id DESC`,
  ).bind(ctx.person.id).all();
  const rows = [];
  const impressions = [];
  for (const r of results) {
    const found = await findSale(ctx.db, r.id);
    const { sale, buyer } = found;
    rows.push(html`<tr id="sale-${sale.id}" data-sale="${sale.id}"><td>${sale.description}</td>
      <td class="n" data-label="${t('buy_units_label')}">${String(sale.units)}</td>
      <td data-label="${t('col_buyer')}">${name(buyer)}</td>
      <td class="n" data-label="${t('fig_total')}">${formatMoney(sale.price, ctx.env)}</td>
      <td data-label="${t('col_when')}">${formatDate(sale.sold_at, ctx.env)}</td>
      <td data-label="${t('col_state')}"><span class="vc-tag${sale.redeemed_at ? ' done' : ''}">${sale.redeemed_at ? t('tag_delivered', { date: formatDate(sale.redeemed_at, ctx.env) }) : t('tag_waiting')}</span></td>
      <td class="vc-step"><a class="vc-msg" href="/messages#sale-${sale.id}-${buyer.id}">${say(t, 'messages_title')}</a></td></tr>`);
    impressions.push(html`<div class="vc-impression-of" id="impression-sale-${sale.id}">
      <h3>${say(t, 'thread_title', { units: sale.units, description: sale.description, name: name(buyer) })}</h3>
      <a href="/people/${buyer.id}/impressions">${say(t, 'impressions_link', { name: name(buyer) })}</a>
      ${await impressionForm(ctx, found)}</div>`);
  }
  return page(ctx, {
    title: t('sales_title'),
    wide: true,
    body: html`${marketTabs(ctx, 'sales')}
      ${rows.length === 0 ? empty(say(t, 'sales_none'), '') : html`<div class="vc-scroll"><table class="tbl vc-table wide stack vc-market-table" data-table="sales">
        <thead><tr><th scope="col">${t('col_what')}</th><th scope="col" class="n">${t('buy_units_label')}</th><th scope="col">${t('col_buyer')}</th><th scope="col" class="n">${t('fig_total')}</th><th scope="col">${t('col_when')}</th><th scope="col">${t('col_state')}</th><th scope="col"><span class="vc-hide">${t('messages_title')}</span></th></tr></thead>
        <tbody>${rows}</tbody></table></div>
      ${group(t('impressions_heading'), impressions, { attrs: html` id="impressions"` })}`}`,
  });
}

// ---------- to deliver (the client) ----------

// What to deliver, one row each: what, how many, for whom, sold by whom (with the
// messages with the seller), when, the voucher code to check, and the button. What was
// delivered sits closed under its heading.
async function deliveriesPage(ctx, { error = null, status = 200 } = {}) {
  const { results } = await ctx.db.prepare(
    `SELECT s.id FROM sale s JOIN listing l ON l.id = s.listing_id JOIN agreement a ON a.id = l.agreement_id
      WHERE a.client_id = ? ORDER BY s.id`,
  ).bind(ctx.person.id).all();
  const open = [];
  const done = [];
  for (const r of results) {
    const { sale, buyer, seller } = await findSale(ctx.db, r.id);
    const what = html`<td>${sale.description}</td><td class="n" data-label="${t('buy_units_label')}">${String(sale.units)}</td><td data-label="${t('col_buyer')}">${name(buyer)}</td>`;
    if (sale.redeemed_at) {
      done.push(html`<tr data-sale="${sale.id}">${what}<td data-label="${t('col_state')}"><span class="vc-tag done">${t('tag_delivered', { date: formatDate(sale.redeemed_at, ctx.env) })}</span></td></tr>`);
    } else {
      // The messages link sits with the seller, apart from the button: a button that can't
      // be undone never sits next to a link (style/CONTEXT.md, the second rule).
      open.push(html`<tr data-sale="${sale.id}">${what}
        <td data-label="${t('seller_caps')}">${name(seller)} <a class="vc-msg" href="/messages#sale-${sale.id}-${seller.id}">${say(t, 'messages_title')}</a></td>
        <td data-label="${t('col_sold_on')}">${formatDate(sale.sold_at, ctx.env)}</td>
        <td data-label="${t('col_code')}"><code class="vc-code-cell" data-code="${sale.code}">${sale.code}</code></td>
        <td class="vc-step"><form method="post" class="only-button" action="/deliveries/${sale.id}">${button(t('delivered_button'), { look: 'bark', small: true })}</form></td></tr>`);
    }
  }
  const head = (cols) => html`<thead><tr>${cols.map(([key, n]) => html`<th scope="col"${n ? html` class="n"` : ''}>${key ? t(key) : ''}</th>`)}</tr></thead>`;
  return page(ctx, {
    title: t('deliveries_title'),
    status,
    wide: true,
    body: html`${marketTabs(ctx, 'deliveries')}
      <p>${say(t, 'deliveries_intro')}</p>
      ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
      ${open.length === 0 ? empty(say(t, 'deliveries_none'), '') : html`<div class="vc-scroll"><table class="tbl vc-table wide stack vc-market-table" data-table="deliveries">
        ${head([['col_what'], ['buy_units_label', true], ['col_buyer'], ['seller_caps'], ['col_sold_on'], ['col_code'], [null]])}
        <tbody>${open}</tbody></table></div>`}
      ${done.length ? drawer(say(t, 'delivered_title'), html`<div class="vc-scroll"><table class="tbl vc-table wide stack vc-market-table" data-table="delivered">
        ${head([['col_what'], ['buy_units_label', true], ['col_buyer'], ['col_state']])}
        <tbody>${done}</tbody></table></div>`) : ''}`,
  });
}

// Only the client who delivers marks it, and only once.
async function markDelivered(ctx) {
  const found = await findSale(ctx.db, ctx.params.sale);
  if (!found || found.client.id !== ctx.person.id) return notFound(ctx);
  const res = await ctx.db.prepare(
    "UPDATE voucher SET redeemed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE sale_id = ? AND redeemed_at IS NULL",
  ).bind(found.sale.id).run();
  if (res.meta.changes !== 1) return deliveriesPage(ctx, { error: t('error_delivered_already'), status: 409 });
  return redirect('/deliveries');
}

// ---------- impressions ----------

// The buyer writes about the seller, the seller about the buyer (after a sale, in the
// marketplace only). Returns who this person writes about for this sale, or null.
const writesAbout = (found, personId) => (
  personId === found.buyer.id ? found.seller : (personId === found.seller.id ? found.buyer : null));

const myImpression = (db, saleId, personId) => db.prepare('SELECT * FROM impression WHERE sale_id = ? AND by_person_id = ?').bind(saleId, personId).first();

// The form to write or edit your impression for one sale ('' when it isn't yours to write).
export async function impressionForm(ctx, found, { error = null } = {}) {
  const about = writesAbout(found, ctx.person.id);
  if (!about || about.id === ctx.person.id) return '';
  const mine = await myImpression(ctx.db, found.sale.id, ctx.person.id);
  if (mine?.removed_at) return html`<p>${say(t, 'impression_removed', { date: formatDate(mine.removed_at, ctx.env) })}</p>`;
  const title = say(t, 'impression_label', { name: name(about) });
  return drawer(title, html`<form method="post" action="/sales/${found.sale.id}/impression">
    ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
    <p>${field({ name: 'text', type: 'textarea', label: title, value: mine?.text ?? '', help: t('impression_help') })}</p>
    <div class="actions">${button(t('impression_button'), { look: 'bark' })}</div>
  </form>`, { level: 3, open: Boolean(error) });
}

async function saveImpression(ctx) {
  const found = await findSale(ctx.db, ctx.params.sale);
  const about = found ? writesAbout(found, ctx.person.id) : null;
  if (!about || about.id === ctx.person.id) return notFound(ctx);
  const text = ((await readForm(ctx.request)).text ?? '').slice(0, TEXT_MAX);
  const back = ctx.person.id === found.buyer.id ? `/purchases/${found.sale.id}` : `/sales#sale-${found.sale.id}`;
  if (!text) return page(ctx, { title: t('impressions_heading'), status: 400, body: html`<p class="error" role="alert">${say(t, 'error_impression_empty')}</p><p><a href="${back}">${say(t, 'back')}</a></p>` });
  const mine = await myImpression(ctx.db, found.sale.id, ctx.person.id);
  if (mine?.removed_at) return notFound(ctx);
  if (mine) {
    // An edit shows as edited.
    if (mine.text !== text) {
      await ctx.db.prepare("UPDATE impression SET text = ?, edited_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").bind(text, mine.id).run();
    }
  } else {
    await ctx.db.prepare('INSERT INTO impression (about_person_id, by_person_id, sale_id, text) VALUES (?, ?, ?, ?)')
      .bind(about.id, ctx.person.id, found.sale.id, text).run();
  }
  return redirect(`/people/${about.id}/impressions`);
}

async function findImpression(db, idText) {
  const id = idFrom(idText);
  return id === null ? null : db.prepare('SELECT * FROM impression WHERE id = ?').bind(id).first();
}

// One reply, by the person written about; they can edit it, and it shows as edited.
async function saveReply(ctx) {
  const impression = await findImpression(ctx.db, ctx.params.impression);
  if (!impression || impression.about_person_id !== ctx.person.id || impression.removed_at) return notFound(ctx);
  const text = ((await readForm(ctx.request)).text ?? '').slice(0, TEXT_MAX);
  const back = `/people/${ctx.person.id}/impressions`;
  if (!text) return page(ctx, { title: t('impressions_heading'), status: 400, body: html`<p class="error" role="alert">${say(t, 'error_impression_empty')}</p><p><a href="${back}">${say(t, 'back')}</a></p>` });
  const reply = await ctx.db.prepare('SELECT * FROM impression_reply WHERE impression_id = ?').bind(impression.id).first();
  if (reply?.removed_at) return notFound(ctx);
  if (reply) {
    if (reply.text !== text) await ctx.db.prepare("UPDATE impression_reply SET text = ?, edited_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").bind(text, reply.id).run();
  } else {
    await ctx.db.prepare('INSERT INTO impression_reply (impression_id, by_person_id, text) VALUES (?, ?, ?)').bind(impression.id, ctx.person.id, text).run();
  }
  return redirect(back);
}

// The admin removes an abusive impression or reply. The removal shows where the text was.
async function removeImpression(ctx) {
  const impression = ctx.person.is_admin === 1 ? await findImpression(ctx.db, ctx.params.impression) : null;
  if (!impression) return notFound(ctx);
  const table = ctx.params.what === 'reply' ? 'impression_reply' : (ctx.params.what === 'impression' ? 'impression' : null);
  if (!table) return notFound(ctx);
  const where = table === 'impression' ? 'id = ?' : 'impression_id = ?';
  await ctx.db.prepare(`UPDATE ${table} SET removed_by = ?, removed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE ${where} AND removed_at IS NULL`)
    .bind(ctx.person.id, impression.id).run();
  return redirect(`/people/${impression.about_person_id}/impressions`);
}

// What was written about one person. Only people signed in to the marketplace see it.
async function impressionsPage(ctx) {
  const id = idFrom(ctx.params.person);
  let about = inMarketplace(ctx.person) && id !== null ? await findById(ctx.db, id) : null;
  // Only people who sell or have bought have this page: an id can't be used to list
  // everyone's first name.
  if (about) {
    const trades = await ctx.db.prepare(
      'SELECT (SELECT COUNT(*) FROM listing WHERE seller_id = ?1) + (SELECT COUNT(*) FROM sale WHERE buyer_id = ?1) AS n',
    ).bind(about.id).first();
    if (trades.n === 0) about = null;
  }
  if (!about) return notFound(ctx);
  const { results } = await ctx.db.prepare('SELECT * FROM impression WHERE about_person_id = ? ORDER BY id DESC').bind(about.id).all();
  const isAdmin = ctx.person.is_admin === 1;
  const removeButton = (impressionId, what) => (isAdmin ? html`
    <form method="post" class="only-button" action="/impressions/${impressionId}/remove/${what}">${button(t('remove_button'), { look: 'bark', small: true })}</form>` : '');
  // Each impression a note: who wrote it, about what, and when on the caps line, the words
  // under it; the reply, if there is one, a note set in under it.
  // The one reply: open while it isn't written; once it is, its edit sits closed.
  const replyForm = (i, reply) => {
    const f = html`<form method="post" action="/impressions/${i.id}/reply">
      <p>${field({ name: 'text', type: 'textarea', label: t('reply_label'), value: reply?.text ?? '', help: t('reply_help') })}</p>
      <div class="actions">${button(t('reply_button'))}</div></form>`;
    return reply ? drawer(t('reply_label'), f, { level: 3 }) : group(null, f);
  };
  const blocks = [];
  for (const i of results) {
    const found = await findSale(ctx.db, i.sale_id);
    const author = await findById(ctx.db, i.by_person_id);
    const reply = await ctx.db.prepare('SELECT * FROM impression_reply WHERE impression_id = ?').bind(i.id).first();
    const date = formatDate(i.created_at, ctx.env);
    const who = found && author.id === found.buyer.id
      ? say(t, 'impression_by_buyer', { author: name(author), description: found.sale.description, client: name(found.client), date })
      : say(t, 'impression_by_seller', { author: name(author), description: found?.sale.description ?? '', date });
    const canReply = ctx.person.id === about.id && !i.removed_at && !reply?.removed_at;
    const said = (row) => (row.removed_at ? html`<p>${say(t, 'impression_removed', { date: formatDate(row.removed_at, ctx.env) })}</p>`
      : html`<p>${row.text}${row.edited_at ? html` <small>(${t('impression_edited')})</small>` : ''}</p>`);
    const replyNote = reply && !i.removed_at ? html`<ol class="vc-notes vc-replies">${note({
      head: say(t, 'reply_by', { name: name(about) }),
      text: html`${said(reply)}${reply.removed_at ? '' : removeButton(i.id, 'reply')}`,
    })}</ol>` : '';
    blocks.push(note({
      head: who,
      text: html`${said(i)}${i.removed_at ? '' : removeButton(i.id, 'impression')}
        ${replyNote}
        ${canReply ? replyForm(i, reply) : ''}`,
      attrs: html` id="impression-${i.id}"`,
    }));
  }
  const admin = normalizeEmail(ctx.env.ADMIN_EMAIL);
  return page(ctx, {
    title: t('impressions_heading'),
    above: crumbs([['/marketplace', say(common, 'nav_marketplace')], [null, t('impressions_heading')]], common('not_found_crumbs')),
    body: html`<p>${say(t, 'impressions_title', { name: name(about) })}</p>
      ${blocks.length === 0 ? empty(say(t, 'impressions_none', { name: name(about) }), '') : html`<ol class="vc-notes vc-impressions">${blocks}</ol>`}
      ${admin ? html`<p><small>${say(t, 'impressions_report', { address: admin })}</small></p>` : ''}`,
  });
}

export const routes = [
  { method: 'GET', path: '/messages', handler: (ctx) => messagesPage(ctx), signedIn: true },
  { method: 'POST', path: '/sales/:sale/messages', handler: sendMessage, signedIn: true },
  { method: 'GET', path: '/sales', handler: salesPage, signedIn: true },
  { method: 'GET', path: '/deliveries', handler: (ctx) => deliveriesPage(ctx), signedIn: true },
  { method: 'POST', path: '/deliveries/:sale', handler: markDelivered, signedIn: true },
  { method: 'POST', path: '/sales/:sale/impression', handler: saveImpression, signedIn: true },
  { method: 'POST', path: '/impressions/:impression/reply', handler: saveReply, signedIn: true },
  { method: 'POST', path: '/impressions/:impression/remove/:what', handler: removeImpression, signedIn: true },
  { method: 'GET', path: '/people/:person/impressions', handler: impressionsPage, signedIn: true },
];
