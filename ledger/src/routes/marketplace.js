// The marketplace: what a provider puts up for sale from an agreement, the page each
// listing has, and the page where the client adds a picture and a description.
// Listing from an agreement goes through forParty, like every /agreements/:id route.
// A listing's own pages are for anyone signed in to the marketplace; only the seller
// closes it, and only the agreement's client adds to it.
import { words } from '../commons.js';
import { html, say, name } from '../pages/html.js';
import { button, box } from '../pages/parts.js';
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
import { pagesNav } from '../agreements/page.js';
import { hasGoods } from '../money/paid-and-owed.js';
import { unitCount } from '../money/units.js';
import { mailIsSetUp, sendMail, MailError } from '../mail.js';

const t = words('marketplace');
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

const pictureTag = (l) => html`<img src="/listings/${l.id}/picture" alt="${t('listing_picture_alt', { description: l.description })}" width="320">`;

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
  return html`<h2>${t('new_title')}</h2>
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
    </form>`;
}

async function listingsPage(ctx, opened, { values = {}, error = null, status = 200 } = {}) {
  const id = opened.agreement.id;
  const frame = (body) => page(ctx, {
    title: t('listings_title'),
    status,
    body: html`<p>${say(words('agreements'), 'page_between', { provider: name(opened.provider), client: name(opened.client) })}</p>
      ${pagesNav(opened, 'listings')}${body}`,
  });
  if (!opened.inForce) return frame(html`<p>${say(t, 'listings_not_in_force')}</p>`);
  if (!hasGoods(opened.inForce)) return frame(html`<p>${say(t, 'listings_no_goods')}</p>`);
  const ended = hasEnded(opened.inForce, ctx.env);

  const isSeller = opened.role === 'provider';
  const count = await countFor(ctx, opened);
  const listings = await listingsOf(ctx.db, opened);
  const asks = await asksOf(ctx.db, opened);
  const m = (c) => formatMoney(c, ctx.env);
  const line = (l) => {
    const asked = asks.get(l.id);
    if (l.closed_at) return html`<li><a href="/listings/${l.id}">${say(t, 'listing_line_closed', { description: l.description, date: formatDate(l.closed_at, ctx.env) })}</a></li>`;
    return html`<li><a href="/listings/${l.id}">${say(t, 'listing_line', {
      description: l.description, price: m(l.price), left: l.units_left, listed: l.units_listed,
    })}</a>
      ${isSeller ? html`
        <a href="/listings/${l.id}/edit">${say(t, 'edit_link')}</a>
        ${asked ? html`<small>${say(t, 'asked_note', { client: name(opened.client), date: formatDate(asked, ctx.env) })}</small>` : ''}` : html`
        ${asked ? html`<small>${say(t, 'request_note', { provider: name(opened.provider) })}</small>` : ''}
        <a href="/listings/${l.id}/details">${say(t, 'details_link')}</a>`}</li>`;
  };
  return frame(html`
    ${isSeller ? '' : html`<p>${say(t, 'listings_intro_client', { provider: name(opened.provider) })}</p>`}
    <p>${say(t, 'listings_left', { left: count.left, agreed: count.agreed })}</p>
    <section id="listings">
      ${listings.length === 0 ? html`<p>${say(t, 'listings_none')}</p>` : html`<ul>${listings.map(line)}</ul>`}
    </section>
    ${ended ? html`<p>${say(t, 'listings_ended')}</p>` : ''}
    ${isSeller && !ended && count.left > 0 ? html`${newListingForm(ctx, opened, count, values, error)}<p class="help-under">${say(t, 'listings_intro_provider')}</p>` : (error ? html`<p class="error" role="alert">${error}</p>` : '')}`);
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
  return page(ctx, {
    title: t('market_title'),
    body: html`<p>${say(t, 'market_intro')}</p>
      <p><a href="/purchases">${say(t, 'purchases_link')}</a>${ctx.person.is_provider === 1 ? html` · <a href="/sales">${say(t, 'sales_title')}</a>` : ''}${ctx.person.is_client === 1 ? html` · <a href="/deliveries">${say(t, 'deliveries_title')}</a>` : ''}</p>
      ${results.length === 0 ? html`<p>${say(t, 'market_none')}</p>` : html`<ul>${results.map((l) => html`<li>
        <a href="/listings/${l.id}">${l.description}</a>:
        ${say(t, 'listing_price', { price: formatMoney(l.price, ctx.env) })}, ${say(t, 'listing_units', { units: l.units_left })}.
        ${say(t, 'listing_seller', { name: name(l) })}</li>`)}</ul>`}`,
  });
}

export async function listingPage(ctx, { values = {}, error = null, status = 200, notice = null } = {}) {
  const found = inMarketplace(ctx.person) ? await findListing(ctx.db, ctx.params.listing) : null;
  if (!found) return notFound(ctx);
  const { listing: l, seller } = found;
  const inviter = seller.let_in_by ? await findById(ctx.db, seller.let_in_by) : null;
  const available = await availableUnits(ctx.db, l);
  return page(ctx, {
    title: l.description,
    status,
    body: html`${notice ? html`<p role="note">${notice}</p>` : ''}${l.closed_at ? html`<p>${say(t, 'listing_closed')}</p>` : ''}
      <p>${pictureTag(l)}${fromFreeKey(l.picture_key) ? html`<small>${say(t, 'picture_credit', {
        author: fromFreeKey(l.picture_key).author, licence: fromFreeKey(l.picture_key).licence,
        source: html`<a href="${fromFreeKey(l.picture_key).source}">Wikimedia Commons</a>`,
      })}</small>` : ''}</p>
      ${l.client_description ? html`<p>${say(t, 'listing_client_words', { text: l.client_description })}</p>` : ''}
      <p>${say(t, 'listing_price', { price: formatMoney(l.price, ctx.env) })}, ${say(t, 'listing_units', { units: available })}.</p>
      <p>${say(t, 'listing_seller', { name: name(seller) })}
        ${inviter ? say(t, 'listing_invited_by', { seller: name(seller), name: name(inviter) }) : say(t, 'listing_signed_up_alone', { seller: name(seller) })}</p>
      <p><a href="/people/${seller.id}/impressions">${say(t, 'impressions_link', { name: name(seller) })}</a></p>
      ${l.closed_at ? '' : (withRealPerson(found) ? html`<p>${say(t, 'listing_buying_closed')}</p>` : buyBox(ctx, found, { available, values, error }))}
      <p><a href="/marketplace">${say(t, 'listing_back')}</a></p>`,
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
      <p><a href="/agreements/${found.agreement.id}/listings">${say(words('agreements'), 'listings_link')}</a></p>` });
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

async function editPage(ctx, { found, opened }, { values = {}, error = null, status = 200 } = {}) {
  const { listing: l } = found;
  const back = html`<p><a href="/agreements/${found.agreement.id}/listings">${say(words('agreements'), 'listings_link')}</a></p>`;
  if (l.closed_at) return page(ctx, { title: t('edit_title'), status: 409, body: html`<p>${say(t, 'listing_closed')}</p>${back}` });
  const most = l.units_left + (await countFor(ctx, opened)).left;
  const locked = await descriptionLocked(ctx.db, l.id);
  // Asking the client sends them a message, which can't be taken back, so it lives here, on
  // the listing's own page, not in the list (style/CONTEXT.md, the second rule).
  const asked = (await asksOf(ctx.db, opened)).get(l.id);
  return page(ctx, {
    title: t('edit_title'),
    status,
    body: html`<p>${say(t, 'listing_line', { description: l.description, price: formatMoney(l.price, ctx.env), left: l.units_left, listed: l.units_listed })}</p>
      <form method="post" action="/listings/${l.id}/edit">
        ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
        <p>${field({ name: 'units', label: t('edit_units_label'), value: values.units ?? String(l.units_left), inputmode: 'numeric', help: t('edit_units_help', { most }) })}</p>
        <p>${field({ name: 'price', label: t('price_label'), value: values.price ?? formatAmount(l.price), inputmode: 'decimal', help: t('edit_price_help') })}</p>
        ${locked ? html`<p>${say(t, 'edit_description_locked')}</p>`
    : html`<p>${field({ name: 'description', label: t('description_label'), value: values.description ?? l.description, help: t('description_help') })}</p>`}
        <div class="actions">${button(t('edit_button'))}</div>
      </form>
      <section id="ask">${asked ? html`<p>${say(t, 'asked_note', { client: name(opened.client), date: formatDate(asked, ctx.env) })}</p>`
    : form({ action: `/listings/${l.id}/ask`, button: say(t, 'ask_button', { client: name(opened.client) }), look: 'bark' })}</section>
      <section id="close"><h2>${t('close_title')}</h2>
        <p>${say(t, 'close_note')}</p>
        <form method="post" class="only-button" action="/listings/${l.id}/close">${button(t('close_button'), { look: 'bark', small: true })}</form>
      </section>${back}`,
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
    body: html`<p>${say(t, 'details_intro', { provider: name(seller), description: l.description })}</p>
      <p>${pictureTag(l)}</p>
      <form method="post" action="/listings/${l.id}/details" enctype="multipart/form-data">
        ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
        <p>${field({ name: 'client_description', type: 'textarea', label: t('details_description_label'), value: values.client_description ?? l.client_description ?? '', required: false })}</p>
        ${box({ id: 'f-picture', label: t('details_picture_label'), control: html`<input id="f-picture" type="file" name="picture" accept="image/jpeg,image/png,image/webp">`, help: t('picture_help', { size: PICTURE_MAX_MB }) })}
        <div class="actions">${button(t('details_button'))}</div>
      </form>
      <p><a href="/agreements/${found.agreement.id}/listings">${say(words('agreements'), 'listings_link')}</a></p>`,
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
