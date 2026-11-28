// The marketplace: what a provider puts up for sale from an agreement, the page each
// listing has, and the page where the client adds a picture and a description.
// Listing from an agreement goes through forParty, like every /agreements/:id route.
// A listing's own pages are for anyone signed in to the marketplace; only the seller
// closes it, and only the agreement's client adds to it.
import { words } from '../commons.js';
import { html, say, name } from '../pages/html.js';
import {
  button, box, linkButton, card, cards, crumbs, alert, empty, initialsOf,
} from '../pages/parts.js';
import { page, redirect, notFound } from '../pages/layout.js';
import { field, form, readForm, readFormWithFiles } from '../pages/form.js';
import { parseMoney, formatMoney, formatAmount, formatDate, today } from '../pages/format.js';
import { randomToken } from '../accounts/tokens.js';
import { findById } from '../accounts/people.js';
import { personNameText } from '../guards/index.js';
import { inMarketplace, findListing, withRealPerson, availableUnits, heldUnits, OPEN_HOLD } from '../marketplace/listings.js';
import { buyBox } from './checkout.js';
import { freePictures, freePicture, freeKey, fromFreeKey, FREE_PICTURES_PATH } from '../marketplace/free-pictures.js';
import { forParty, openForParty, entriesOf, liveEntries, listedUnitsOf } from '../agreements/read.js';
import { pagesNav, plate, fig } from '../agreements/page.js';
import { marketTabs, listingArt, tiles, group } from '../marketplace/page-parts.js';
import { hasGoods } from '../money/paid-and-owed.js';
import { unitCount } from '../money/units.js';
import { mailIsSetUp, sendMail, MailError } from '../mail.js';

const t = words('marketplace');
const a = words('agreements');
const common = words('common');
const party = (handler) => forParty(handler, notFound);
// An agreement whose end date has passed: its goods not yet sold are no longer owed
// (commons/rules/defaults.md), so nothing new is listed from it.
const hasEnded = (version, env) => Boolean(version.end_date) && version.end_date < today(env);

const PICTURE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const PICTURE_MAX_MB = 5;
const DESCRIPTION_MAX = 300;

// Checks a picture from a form. Returns { error } or { file } (file may be null).
function readPicture(files) {
  const file = files.picture ?? null;
  if (!file) return { file: null };
  if (!PICTURE_TYPES.has(file.type)) return { error: t('error_picture_type') };
  if (file.size > PICTURE_MAX_MB * 1024 * 1024) return { error: t('error_picture_big', { size: PICTURE_MAX_MB }) };
  return { file };
}

async function storePicture(env, file) {
  const key = `pictures/${randomToken()}`;
  await env.FILES.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  return key;
}


// ---------- an agreement's listings ----------

async function countFor(ctx, opened) {
  const entries = liveEntries(await entriesOf(ctx.db, opened));
  return unitCount(opened.inForce.goods_units, entries, await listedUnitsOf(ctx.db, opened));
}

async function listingsOf(db, opened) {
  const { results } = await db.prepare('SELECT * FROM listing WHERE agreement_id = ? ORDER BY id DESC').bind(opened.agreement.id).all();
  return results;
}

async function asksOf(db, opened) {
  const { results } = await db.prepare(
    `SELECT about_listing_id, MAX(sent_at) AS sent_at FROM message
      WHERE about = 'picture request' AND about_listing_id IN (SELECT id FROM listing WHERE agreement_id = ?)
      GROUP BY about_listing_id`,
  ).bind(opened.agreement.id).all();
  return new Map(results.map((r) => [r.about_listing_id, r.sent_at]));
}

function newListingForm(ctx, opened, count, values, error) {
  const v = opened.inForce;
  return group(t('new_title'), html`<p>${say(t, 'listings_intro_provider')}</p>
    <form method="post" action="/agreements/${opened.agreement.id}/listings" enctype="multipart/form-data">
      ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
      <p>${field({ name: 'description', label: t('description_label'), value: values.description ?? '', help: t('description_help') })}</p>
      <p>${field({
        name: 'price', label: t('price_label'), value: values.price ?? formatAmount(v.goods_unit_price), inputmode: 'decimal',
        help: t('price_help', { price: formatMoney(v.goods_unit_price, ctx.env) }),
      })}</p>
      <p>${field({ name: 'units', label: t('units_label'), value: values.units ?? '', inputmode: 'numeric', help: t('units_help', { left: count.left }) })}</p>
      ${box({ id: 'f-picture', label: t('picture_label'), control: html`<input id="f-picture" type="file" name="picture" accept="image/jpeg,image/png,image/webp">`, help: t('picture_help', { size: PICTURE_MAX_MB }) })}
      ${box({ id: 'f-free-picture', label: t('free_picture_label'), help: t('free_picture_help'), control: html`<select id="f-free-picture" name="free_picture">
        <option value="">${t('free_picture_none')}</option>
        ${freePictures().map((f) => html`<option value="${f.file}"${values.free_picture === f.file ? html` selected` : ''}>${f.shows}</option>`)}
      </select>` })}
      <div class="actions">${button(t('list_button'))}</div>
    </form>`, { attrs: html` id="new-listing"` });
}

// The agreement's listings, one row each: what, its price, how many are for sale of how
// many were listed, open or closed, and the seller's or the client's step for it.
function listingsTable(ctx, opened, listings, asks) {
  const isSeller = opened.role === 'provider';
  const col = (key) => t(key);
  const step = (l) => {
    if (l.closed_at) return '';
    const asked = asks.get(l.id);
    return isSeller
      ? html`${linkButton(`/listings/${l.id}/edit`, say(t, 'edit_link'), { look: 'bark', small: true })}
        ${asked ? html`<small>${say(t, 'asked_note', { client: name(opened.client), date: formatDate(asked, ctx.env) })}</small>` : ''}`
      : html`${asked ? html`<small>${say(t, 'request_note', { provider: name(opened.provider) })}</small>` : ''}
        ${linkButton(`/listings/${l.id}/details`, say(t, 'details_link'), { look: 'bark', small: true })}`;
  };
  return html`<div class="vc-scroll"><table class="tbl vc-table wide stack vc-market-table" data-table="listings">
    <thead><tr><th scope="col">${col('col_what')}</th><th scope="col" class="n">${col('price_label')}</th><th scope="col" class="n">${col('col_for_sale')}</th><th scope="col" class="n">${col('col_listed')}</th><th scope="col">${col('col_state')}</th><th scope="col"><span class="vc-hide">${col('col_step')}</span></th></tr></thead>
    <tbody>${listings.map((l) => html`<tr data-listing="${l.id}"><td><a href="/listings/${l.id}">${l.description}</a></td>
      <td class="n" data-label="${col('price_label')}">${formatMoney(l.price, ctx.env)}</td>
      <td class="n" data-label="${col('col_for_sale')}">${l.closed_at ? '–' : String(l.units_left)}</td>
      <td class="n" data-label="${col('col_listed')}">${String(l.units_listed)}</td>
      <td data-label="${col('col_state')}"><span class="vc-tag${l.closed_at ? '' : ' done'}">${l.closed_at ? t('tag_closed', { date: formatDate(l.closed_at, ctx.env) }) : t('tag_open')}</span></td>
      <td class="vc-step">${step(l)}</td></tr>`)}</tbody>
  </table></div>`;
}

async function listingsPage(ctx, opened, { values = {}, error = null, status = 200 } = {}) {
  const frame = (body) => page(ctx, {
    title: t('listings_title'),
    status,
    wide: true,
    body: html`<p>${say(a, 'page_between', { provider: name(opened.provider), client: name(opened.client) })}</p>
      ${pagesNav(opened, 'listings')}${body}`,
  });
  if (!opened.inForce) return frame(html`<p>${say(t, 'listings_not_in_force')}</p>`);
  if (!hasGoods(opened.inForce)) return frame(html`<p>${say(t, 'listings_no_goods')}</p>`);
  const ended = hasEnded(opened.inForce, ctx.env);

  const isSeller = opened.role === 'provider';
  const count = await countFor(ctx, opened);
  const listings = await listingsOf(ctx.db, opened);
  const asks = await asksOf(ctx.db, opened);
  // How many units there are to list, as figures: agreed, in the marketplace now, and
  // what can still be listed (the one count, ../money/units.js).
  const units = plate('units', opened.inForce.goods_unit, [
    fig('units.agreed', a('fig_agreed'), String(count.agreed)),
    fig('units.listed', a('fig_listed'), String(count.listed)),
    fig('units.left', t('fig_can_list'), String(count.left), { lead: true }),
  ]);
  return frame(html`
    ${isSeller ? '' : html`<p>${say(t, 'listings_intro_client', { provider: name(opened.provider) })}</p>`}
    ${ended ? alert('info', say(t, 'listings_ended'), '') : ''}
    <div class="vc-plates one">${units}</div>
    <section id="listings">
      ${listings.length === 0 ? empty(say(t, 'listings_none'), '') : listingsTable(ctx, opened, listings, asks)}
    </section>
    ${isSeller && !ended && count.left > 0 ? newListingForm(ctx, opened, count, values, error) : (error ? html`<p class="error" role="alert">${error}</p>` : '')}`);
}

async function createListing(ctx, opened) {
  const { values, files } = await readFormWithFiles(ctx.request);
  const refuse = (error, status = 400) => listingsPage(ctx, opened, { values, error, status });
  if (opened.role !== 'provider') return refuse(t('error_only_provider', { provider: personNameText(opened.provider) }), 403);
  if (!opened.inForce) return refuse(t('listings_not_in_force'), 409);
  if (!hasGoods(opened.inForce)) return refuse(t('listings_no_goods'), 409);
  if (hasEnded(opened.inForce, ctx.env)) return refuse(t('listings_ended'), 409);

  const description = (values.description ?? '').slice(0, DESCRIPTION_MAX);
  if (!description) return refuse(t('error_description'));
  const price = parseMoney(values.price);
  if (price === null || price <= 0) return refuse(t('error_price'));
  const units = /^\d+$/.test(values.units ?? '') ? Number(values.units) : 0;
  if (!Number.isSafeInteger(units) || units < 1) return refuse(t('error_units'));
  // The one count of units: what is left after sales, units used or given, and the
  // units already sitting in open listings.
  const { left, listed } = await countFor(ctx, opened);
  if (units > left) return refuse(t('error_units_left', { left }));
  const picture = readPicture(files);
  if (picture.error) return refuse(picture.error);

  // The seller's own picture comes first; then a free one, if picked; then a plain drawing.
  const free = !picture.file && values.free_picture ? freePicture(values.free_picture) : null;
  if (!picture.file && values.free_picture && !free) return refuse(t('error_free_picture'));
  const key = picture.file ? await storePicture(ctx.env, picture.file) : (free ? freeKey(free.file) : null);
  // Written only if nothing else was listed from this agreement since the count was
  // read, so two requests at once can't both take the same units.
  const made = await ctx.db.prepare(
    `INSERT INTO listing (agreement_id, seller_id, description, price, picture_key, picture_source, picture_type, units_listed, units_left)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8
      WHERE COALESCE((SELECT SUM(units_left) FROM listing WHERE agreement_id = ?1 AND closed_at IS NULL), 0) = ?9`,
  ).bind(opened.agreement.id, ctx.person.id, description, price, key, picture.file ? 'provider' : (free ? 'free' : null), picture.file ? picture.file.type : null, units, listed).run();
  if (made.meta.changes !== 1) return refuse(t('error_units_left', { left: (await countFor(ctx, opened)).left }), 409);
  return redirect(`/agreements/${opened.agreement.id}/listings#listings`);
}

// ---------- the marketplace ----------

async function marketplace(ctx) {
  if (!inMarketplace(ctx.person)) return notFound(ctx);
  const { results } = await ctx.db.prepare(
    `SELECT l.*, p.first_name, p.made_up FROM listing l JOIN person p ON p.id = l.seller_id
      WHERE l.closed_at IS NULL AND l.units_left > 0 ORDER BY l.id DESC`,
  ).all();
  // One card per listing: its picture, what it is, the price of one, how many, who sells.
  const listingCard = (l) => card({
    picture: listingArt(l),
    name: l.description,
    sub: say(t, 'listing_price', { price: formatMoney(l.price, ctx.env) }),
    text: say(t, 'listing_seller', { name: name(l) }),
    badges: [say(t, 'listing_units', { units: l.units_left })],
    action: linkButton(`/listings/${l.id}`, say(t, 'see_it'), { look: 'bark', small: true }),
    attrs: html` data-listing="${l.id}"`,
  });
  return page(ctx, {
    title: t('market_title'),
    wide: true,
    slip: { caps: t('market_slip'), text: String(results.length) },
    body: html`${marketTabs(ctx, 'market')}
      <p>${say(t, 'market_intro')}</p>
      ${results.length === 0 ? empty(say(t, 'market_none'), '') : html`<div class="vc-market-cards">${cards(results.map(listingCard))}</div>`}`,
  });
}

export async function listingPage(ctx, { values = {}, error = null, status = 200, notice = null } = {}) {
  const found = inMarketplace(ctx.person) ? await findListing(ctx.db, ctx.params.listing) : null;
  if (!found) return notFound(ctx);
  const { listing: l, seller } = found;
  const inviter = seller.let_in_by ? await findById(ctx.db, seller.let_in_by) : null;
  const available = await availableUnits(ctx.db, l);
  const free = fromFreeKey(l.picture_key);
  // The seller on the pack's card: a neighbour on a read-only plate, how they came in,
  // and what people wrote about them.
  const sellerCard = card({
    initials: initialsOf(seller.first_name),
    name: name(seller),
    sub: t('seller_caps'),
    text: html`${inviter ? say(t, 'listing_invited_by', { seller: name(seller), name: name(inviter) }) : say(t, 'listing_signed_up_alone', { seller: name(seller) })}
      <a href="/people/${seller.id}/impressions">${say(t, 'impressions_link', { name: name(seller) })}</a>`,
    attrs: html` data-seller="${seller.id}"`,
  });
  return page(ctx, {
    title: l.description,
    status,
    wide: true,
    above: crumbs([['/marketplace', say(common, 'nav_marketplace')], [null, l.description]], common('not_found_crumbs')),
    body: html`${notice ? alert('info', notice, '') : ''}${l.closed_at ? alert('info', say(t, 'listing_closed'), '') : ''}
      <div class="vc-listing">
        <div class="vc-listing-art">${listingArt(l)}
          ${free ? html`<small>${say(t, 'picture_credit', {
            author: free.author, licence: free.licence, source: html`<a href="${free.source}">Wikimedia Commons</a>`,
          })}</small>` : ''}
          ${l.client_description ? html`<p>${say(t, 'listing_client_words', { text: l.client_description })}</p>` : ''}
        </div>
        <div class="vc-listing-side">
          ${tiles([
            { key: 'listing.price', label: t('price_label'), value: formatMoney(l.price, ctx.env) },
            { key: 'listing.available', label: t('fig_available'), value: String(available) },
          ])}
          <div class="vc-market-cards one">${cards([sellerCard])}</div>
          ${l.closed_at ? '' : (withRealPerson(found) ? alert('info', say(t, 'listing_buying_closed'), '') : buyBox(ctx, found, { available, values, error }))}
        </div>
      </div>`,
  });
}

// A plain picture for a listing without one.
const PLACEHOLDER = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240" role="img"><rect width="320" height="240" fill="#e8e4da"/><path d="M40 190l70-80 50 55 40-40 80 65z" fill="#b9b2a3"/><circle cx="235" cy="70" r="22" fill="#b9b2a3"/></svg>`;

async function picture(ctx) {
  const found = inMarketplace(ctx.person) ? await findListing(ctx.db, ctx.params.listing) : null;
  if (!found) return notFound(ctx);
  const { listing: l } = found;
  const free = fromFreeKey(l.picture_key);
  if (free) return redirect(`${FREE_PICTURES_PATH}/${free.file}`);
  const file = l.picture_key ? await ctx.env.FILES.get(l.picture_key) : null;
  const headers = { 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store' };
  if (!file || !PICTURE_TYPES.has(l.picture_type)) {
    return new Response(PLACEHOLDER, { headers: { ...headers, 'content-type': 'image/svg+xml' } });
  }
  return new Response(await file.arrayBuffer(), { headers: { ...headers, 'content-type': l.picture_type } });
}

// Only the seller, and only an open listing. Anyone else gets the not-found page.
async function sellersListing(ctx) {
  const found = await findListing(ctx.db, ctx.params.listing);
  return found && ctx.person && found.listing.seller_id === ctx.person.id ? found : null;
}

async function closeListing(ctx) {
  const found = await sellersListing(ctx);
  if (!found) return notFound(ctx);
  if (found.listing.closed_at) return redirect(`/agreements/${found.agreement.id}/listings#listings`);
  // Its unsold units go back to the agreement: the one count reads open listings only.
  // Closed only if nobody is paying, in one statement, so a buyer who starts paying at
  // the same moment can't end up holding a unit of a closed listing.
  const closed = await ctx.db.prepare(
    `UPDATE listing SET closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?1 AND closed_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM hold h WHERE h.listing_id = ?1 AND ${OPEN_HOLD})`,
  ).bind(found.listing.id).run();
  if (closed.meta.changes !== 1) {
    return page(ctx, { title: t('listings_title'), status: 409, body: html`<p class="error" role="alert">${say(t, 'error_close_paying')}</p>
      <p><a href="/agreements/${found.agreement.id}/listings">${say(a, 'listings_link')}</a></p>` });
  }
  return redirect(`/agreements/${found.agreement.id}/listings#listings`);
}

// ---------- the seller changes an open listing ----------

// The description is what a buyer bought, so it stops changing once something was sold
// from the listing or while someone is paying for it.
const DESCRIPTION_LOCKED = `(EXISTS (SELECT 1 FROM sale s WHERE s.listing_id = ?1)
  OR EXISTS (SELECT 1 FROM hold h WHERE h.listing_id = ?1 AND ${OPEN_HOLD}))`;
const descriptionLocked = async (db, listingId) => (await db.prepare(`SELECT ${DESCRIPTION_LOCKED} AS locked`).bind(listingId).first()).locked === 1;

// The seller's open listing with its agreement opened for them, or null.
async function listingToChange(ctx) {
  const found = await sellersListing(ctx);
  if (!found) return null;
  const opened = await openForParty(ctx, found.agreement.id);
  return opened && opened.inForce ? { found, opened } : null;
}

// The way back up from a listing's own page for its seller or its client: the
// agreement's listings, the listing, and where you are.
const listingCrumbs = (found, here) => crumbs([
  [`/agreements/${found.agreement.id}/listings`, say(a, 'listings_link')],
  [`/listings/${found.listing.id}`, found.listing.description],
  [null, here],
], common('not_found_crumbs'));

async function editPage(ctx, { found, opened }, { values = {}, error = null, status = 200 } = {}) {
  const { listing: l } = found;
  const back = html`<p><a href="/agreements/${found.agreement.id}/listings">${say(a, 'listings_link')}</a></p>`;
  if (l.closed_at) return page(ctx, { title: t('edit_title'), status: 409, body: html`<p>${say(t, 'listing_closed')}</p>${back}` });
  const most = l.units_left + (await countFor(ctx, opened)).left;
  const locked = await descriptionLocked(ctx.db, l.id);
  // Asking the client sends them a message, which can't be taken back, so it lives here, on
  // the listing's own page, not in the list (style/CONTEXT.md, the second rule).
  const asked = (await asksOf(ctx.db, opened)).get(l.id);
  return page(ctx, {
    title: t('edit_title'),
    status,
    above: listingCrumbs(found, t('edit_title')),
    body: html`${group(t('edit_caps'), html`<form method="post" action="/listings/${l.id}/edit">
        ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
        <p>${field({ name: 'units', label: t('edit_units_label'), value: values.units ?? String(l.units_left), inputmode: 'numeric', help: t('edit_units_help', { most }) })}</p>
        <p>${field({ name: 'price', label: t('price_label'), value: values.price ?? formatAmount(l.price), inputmode: 'decimal', help: t('edit_price_help') })}</p>
        ${locked ? html`<p>${say(t, 'edit_description_locked')}</p>`
    : html`<p>${field({ name: 'description', label: t('description_label'), value: values.description ?? l.description, help: t('description_help') })}</p>`}
        <div class="actions">${button(t('edit_button'))}</div>
      </form>`)}
      <section id="ask">${group(t('details_title'), asked ? html`<p>${say(t, 'asked_note', { client: name(opened.client), date: formatDate(asked, ctx.env) })}</p>`
    : form({ action: `/listings/${l.id}/ask`, button: say(t, 'ask_button', { client: name(opened.client) }), look: 'bark' }))}</section>
      <section id="close">${group(t('close_title'), html`<p>${say(t, 'close_note')}</p>
        <form method="post" class="only-button" action="/listings/${l.id}/close">${button(t('close_button'), { look: 'verm', small: true })}</form>`)}
      </section>`,
  });
}

async function showEdit(ctx) {
  const mine = await listingToChange(ctx);
  return mine ? editPage(ctx, mine) : notFound(ctx);
}

async function saveEdit(ctx) {
  const mine = await listingToChange(ctx);
  if (!mine) return notFound(ctx);
  const { found, opened } = mine;
  const { listing: l } = found;
  const values = await readForm(ctx.request);
  const refuse = (error, status = 400) => editPage(ctx, mine, { values, error, status });
  if (l.closed_at) return refuse(t('error_closed'), 409);

  const price = parseMoney(values.price);
  if (price === null || price <= 0) return refuse(t('error_price'));
  const units = /^\d+$/.test(values.units ?? '') ? Number(values.units) : 0;
  if (!Number.isSafeInteger(units) || units < 1) return refuse(t('error_units'));
  // Raising goes through the one count, like listing: what this listing still has plus
  // what the agreement has left. Lowering stops at what someone is paying for now.
  const count = await countFor(ctx, opened);
  const most = l.units_left + count.left;
  if (units > most) return refuse(t('error_edit_units_most', { most }));
  const held = await heldUnits(ctx.db, l.id);
  if (units < held) return refuse(t('error_units_paying', { held }), 409);
  const description = values.description === undefined ? l.description : values.description.slice(0, DESCRIPTION_MAX);
  if (!description) return refuse(t('error_description'));
  const newWords = description !== l.description;
  if (newWords && await descriptionLocked(ctx.db, l.id)) return refuse(t('edit_description_locked'), 409);

  // One statement, written only if nothing moved since it was read: the listing's own
  // units, what the agreement has in open listings, what is being paid for, and, when
  // the description changes, that nothing was sold and nobody is paying.
  const saved = await ctx.db.prepare(
    `UPDATE listing SET units_listed = units_listed + (?2 - units_left), units_left = ?2, price = ?3, description = ?4
      WHERE id = ?1 AND closed_at IS NULL AND units_left = ?5
        AND COALESCE((SELECT SUM(x.units_left) FROM listing x WHERE x.agreement_id = ?6 AND x.closed_at IS NULL), 0) = ?7
        AND ?2 >= COALESCE((SELECT SUM(h.units) FROM hold h WHERE h.listing_id = ?1 AND ${OPEN_HOLD}), 0)
        AND (?8 = 0 OR NOT ${DESCRIPTION_LOCKED})`,
  ).bind(l.id, units, price, description, l.units_left, found.agreement.id, count.listed, newWords ? 1 : 0).run();
  if (saved.meta.changes !== 1) {
    const again = await listingToChange(ctx);
    return again ? editPage(ctx, again, { error: t('error_edit_moved'), status: 409 }) : notFound(ctx);
  }
  return redirect(`/agreements/${found.agreement.id}/listings#listings`);
}

async function askClient(ctx) {
  const found = await sellersListing(ctx);
  if (!found || found.listing.closed_at) return notFound(ctx);
  const { listing: l, seller, client, agreement } = found;
  const text = t('ask_message', {
    provider: personNameText(seller), description: l.description, link: `${ctx.url.origin}/listings/${l.id}/details`,
  });
  await ctx.db.prepare(
    "INSERT INTO message (to_id, from_id, about, about_listing_id, text) VALUES (?, ?, 'picture request', ?, ?)",
  ).bind(client.id, seller.id, l.id, text).run();
  // The message in the system is the record; the email is sent when email is set up.
  if (mailIsSetUp(ctx.env)) {
    try {
      await sendMail(ctx.env, { to: client.email, subject: t('ask_email_subject'), text });
    } catch (e) {
      if (!(e instanceof MailError)) throw e;
    }
  }
  return redirect(`/agreements/${agreement.id}/listings#listings`);
}

// ---------- the client adds a picture and a description ----------

// Only the client of the agreement the listing comes from.
async function clientsListing(ctx) {
  const found = await findListing(ctx.db, ctx.params.listing);
  return found && ctx.person && found.agreement.client_id === ctx.person.id ? found : null;
}

function detailsPage(ctx, found, { values = {}, error = null, status = 200 } = {}) {
  const { listing: l, seller } = found;
  return page(ctx, {
    title: t('details_title'),
    status,
    wide: true,
    above: listingCrumbs(found, t('details_title')),
    body: html`<p>${say(t, 'details_intro', { provider: name(seller), description: l.description })}</p>
      <div class="vc-listing">
        <div class="vc-listing-art">${listingArt(l)}</div>
        <div class="vc-listing-side">${group(null, html`<form method="post" action="/listings/${l.id}/details" enctype="multipart/form-data">
          ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
          <p>${field({ name: 'client_description', type: 'textarea', label: t('details_description_label'), value: values.client_description ?? l.client_description ?? '', required: false })}</p>
          ${box({ id: 'f-picture', label: t('details_picture_label'), control: html`<input id="f-picture" type="file" name="picture" accept="image/jpeg,image/png,image/webp">`, help: t('picture_help', { size: PICTURE_MAX_MB }) })}
          <div class="actions">${button(t('details_button'))}</div>
        </form>`)}</div>
      </div>`,
  });
}

async function showDetails(ctx) {
  const found = await clientsListing(ctx);
  return found ? detailsPage(ctx, found) : notFound(ctx);
}

async function saveDetails(ctx) {
  const found = await clientsListing(ctx);
  if (!found) return notFound(ctx);
  const { values, files } = await readFormWithFiles(ctx.request);
  const refuse = (error, status = 400) => detailsPage(ctx, found, { values, error, status });
  if (found.listing.closed_at) return refuse(t('error_closed'), 409);
  const words_ = (values.client_description ?? '').slice(0, DESCRIPTION_MAX * 3);
  const pic = readPicture(files);
  if (pic.error) return refuse(pic.error);
  if (!words_ && !pic.file && !found.listing.client_description) return refuse(t('error_details_empty'));
  if (pic.file) {
    const key = await storePicture(ctx.env, pic.file);
    await ctx.db.prepare("UPDATE listing SET picture_key = ?, picture_type = ?, picture_source = 'client' WHERE id = ?")
      .bind(key, pic.file.type, found.listing.id).run();
  }
  await ctx.db.prepare('UPDATE listing SET client_description = ? WHERE id = ?').bind(words_ || null, found.listing.id).run();
  return redirect(`/listings/${found.listing.id}`);
}

export const routes = [
  { method: 'GET', path: '/marketplace', handler: marketplace, signedIn: true },
  { method: 'GET', path: '/agreements/:id/listings', handler: party((ctx, opened) => listingsPage(ctx, opened)) },
  { method: 'POST', path: '/agreements/:id/listings', handler: party(createListing) },
  { method: 'GET', path: '/listings/:listing', handler: (ctx) => listingPage(ctx), signedIn: true },
  { method: 'GET', path: '/listings/:listing/picture', handler: picture, signedIn: true },
  { method: 'POST', path: '/listings/:listing/close', handler: closeListing, signedIn: true },
  { method: 'GET', path: '/listings/:listing/edit', handler: showEdit, signedIn: true },
  { method: 'POST', path: '/listings/:listing/edit', handler: saveEdit, signedIn: true },
  { method: 'POST', path: '/listings/:listing/ask', handler: askClient, signedIn: true },
  { method: 'GET', path: '/listings/:listing/details', handler: showDetails, signedIn: true },
  { method: 'POST', path: '/listings/:listing/details', handler: saveDetails, signedIn: true },
];
