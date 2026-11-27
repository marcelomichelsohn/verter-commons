// The marketplace: what a provider puts up for sale from an agreement, the page each
// listing has, and the page where the client adds a picture and a description.
// Listing from an agreement goes through forParty, like every /agreements/:id route.
// A listing's own pages are for anyone signed in to the marketplace; only the seller
// closes it, and only the agreement's client adds to it.
import { words } from '../commons.js';
import { html, say, name } from '../pages/html.js';
import { page, redirect, notFound } from '../pages/layout.js';
import { field, readForm, readFormWithFiles } from '../pages/form.js';
import { parseMoney, formatMoney, formatAmount, formatDate } from '../pages/format.js';
import { randomToken } from '../accounts/tokens.js';
import { findById } from '../accounts/people.js';
import { forParty, entriesOf, liveEntries, listedUnitsOf } from '../agreements/read.js';
import { pagesNav } from '../agreements/page.js';
import { hasGoods } from '../money/paid-and-owed.js';
import { unitCount } from '../money/units.js';
import { mailIsSetUp, sendMail, MailError } from '../mail.js';

const t = words('marketplace');
const party = (handler) => forParty(handler, notFound);

const PICTURE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const PICTURE_MAX_MB = 5;
const DESCRIPTION_MAX = 300;

// Everyone with an account is in the marketplace: providers and clients from their
// first day, anyone else by a provider's invitation (commons/rules/hard-lines.md).
const inMarketplace = (p) => Boolean(p) && (p.is_provider === 1 || p.is_client === 1 || p.is_market === 1);

const listingId = (text) => (/^[1-9]\d{0,15}$/.test(text ?? '') ? Number(text) : null);

// A listing with the agreement it comes from and its people, or null.
async function findListing(db, idText) {
  const id = listingId(String(idText ?? ''));
  if (id === null) return null;
  const listing = await db.prepare('SELECT * FROM listing WHERE id = ?').bind(id).first();
  if (!listing) return null;
  const agreement = await db.prepare('SELECT id, provider_id, client_id FROM agreement WHERE id = ?').bind(listing.agreement_id).first();
  const seller = await findById(db, listing.seller_id);
  const client = await findById(db, agreement.client_id);
  return { listing, agreement, seller, client };
}

// Buying is closed during the alpha on a listing from an agreement with a real person:
// either of its two people not labelled made up.
const withRealPerson = (found) => found.seller.made_up !== 1 || found.client.made_up !== 1;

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
      <p><label>${t('picture_label')}<br><input type="file" name="picture" accept="image/jpeg,image/png,image/webp"></label>
        <small>${t('picture_help', { size: PICTURE_MAX_MB })}</small></p>
      <p><button type="submit">${t('list_button')}</button></p>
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
        <form method="post" action="/listings/${l.id}/close"><button type="submit">${t('close_button')}</button></form>
        ${asked ? html`<small>${say(t, 'asked_note', { client: name(opened.client), date: formatDate(asked, ctx.env) })}</small>` : html`
        <form method="post" action="/listings/${l.id}/ask"><button type="submit">${say(t, 'ask_button', { client: name(opened.client) })}</button></form>`}` : html`
        ${asked ? html`<small>${say(t, 'request_note', { provider: name(opened.provider) })}</small>` : ''}
        <a href="/listings/${l.id}/details">${say(t, 'details_link')}</a>`}</li>`;
  };
  return frame(html`
    <p>${isSeller ? say(t, 'listings_intro_provider') : say(t, 'listings_intro_client', { provider: name(opened.provider) })}</p>
    <p>${say(t, 'listings_left', { left: count.left, agreed: count.agreed })}</p>
    <section id="listings">
      ${listings.length === 0 ? html`<p>${say(t, 'listings_none')}</p>` : html`<ul>${listings.map(line)}</ul>`}
      ${isSeller && listings.some((l) => !l.closed_at) ? html`<p><small>${say(t, 'close_note')}</small></p>` : ''}
    </section>
    ${isSeller && count.left > 0 ? newListingForm(ctx, opened, count, values, error) : (error ? html`<p class="error" role="alert">${error}</p>` : '')}`);
}

async function createListing(ctx, opened) {
  const { values, files } = await readFormWithFiles(ctx.request);
  const refuse = (error, status = 400) => listingsPage(ctx, opened, { values, error, status });
  if (opened.role !== 'provider') return refuse(t('error_only_provider', { provider: opened.provider.first_name }), 403);
  if (!opened.inForce) return refuse(t('listings_not_in_force'), 409);
  if (!hasGoods(opened.inForce)) return refuse(t('listings_no_goods'), 409);

  const description = (values.description ?? '').slice(0, DESCRIPTION_MAX);
  if (!description) return refuse(t('error_description'));
  const price = parseMoney(values.price);
  if (price === null || price <= 0) return refuse(t('error_price'));
  const units = /^\d+$/.test(values.units ?? '') ? Number(values.units) : 0;
  if (!Number.isSafeInteger(units) || units < 1) return refuse(t('error_units'));
  // The one count of units: what is left after sales, units used or given, and the
  // units already sitting in open listings.
  const { left } = await countFor(ctx, opened);
  if (units > left) return refuse(t('error_units_left', { left }));
  const picture = readPicture(files);
  if (picture.error) return refuse(picture.error);

  const key = picture.file ? await storePicture(ctx.env, picture.file) : null;
  await ctx.db.prepare(
    `INSERT INTO listing (agreement_id, seller_id, description, price, picture_key, picture_source, picture_type, units_listed, units_left)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(opened.agreement.id, ctx.person.id, description, price, key, key ? 'provider' : 'free', key ? picture.file.type : null, units, units).run();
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
      ${results.length === 0 ? html`<p>${say(t, 'market_none')}</p>` : html`<ul>${results.map((l) => html`<li>
        <a href="/listings/${l.id}">${l.description}</a>:
        ${say(t, 'listing_price', { price: formatMoney(l.price, ctx.env) })}, ${say(t, 'listing_units', { units: l.units_left })}.
        ${say(t, 'listing_seller', { name: name(l) })}</li>`)}</ul>`}`,
  });
}

async function listingPage(ctx) {
  const found = inMarketplace(ctx.person) ? await findListing(ctx.db, ctx.params.listing) : null;
  if (!found) return notFound(ctx);
  const { listing: l, seller } = found;
  const inviter = seller.let_in_by ? await findById(ctx.db, seller.let_in_by) : null;
  return page(ctx, {
    title: l.description,
    body: html`${l.closed_at ? html`<p>${say(t, 'listing_closed')}</p>` : ''}
      <p>${pictureTag(l)}</p>
      ${l.client_description ? html`<p>${say(t, 'listing_client_words', { text: l.client_description })}</p>` : ''}
      <p>${say(t, 'listing_price', { price: formatMoney(l.price, ctx.env) })}, ${say(t, 'listing_units', { units: l.units_left })}.</p>
      <p>${say(t, 'listing_seller', { name: name(seller) })}
        ${inviter ? say(t, 'listing_invited_by', { seller: name(seller), name: name(inviter) }) : say(t, 'listing_signed_up_alone', { seller: name(seller) })}</p>
      ${l.closed_at ? '' : html`<p>${say(t, withRealPerson(found) ? 'listing_buying_closed' : 'listing_buy_not_yet')}</p>`}
      <p><a href="/marketplace">${say(t, 'listing_back')}</a></p>`,
  });
}

// A plain picture for a listing without one.
const PLACEHOLDER = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240" role="img"><rect width="320" height="240" fill="#e8e4da"/><path d="M40 190l70-80 50 55 40-40 80 65z" fill="#b9b2a3"/><circle cx="235" cy="70" r="22" fill="#b9b2a3"/></svg>`;

async function picture(ctx) {
  const found = inMarketplace(ctx.person) ? await findListing(ctx.db, ctx.params.listing) : null;
  if (!found) return notFound(ctx);
  const { listing: l } = found;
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
  // Its unsold units go back to the agreement: the one count reads open listings only.
  await ctx.db.prepare("UPDATE listing SET closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND closed_at IS NULL")
    .bind(found.listing.id).run();
  return redirect(`/agreements/${found.agreement.id}/listings#listings`);
}

async function askClient(ctx) {
  const found = await sellersListing(ctx);
  if (!found || found.listing.closed_at) return notFound(ctx);
  const { listing: l, seller, client, agreement } = found;
  const text = t('ask_message', {
    provider: seller.first_name, description: l.description, link: `${ctx.url.origin}/listings/${l.id}/details`,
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
        <p><label>${t('details_picture_label')}<br><input type="file" name="picture" accept="image/jpeg,image/png,image/webp"></label>
          <small>${t('picture_help', { size: PICTURE_MAX_MB })}</small></p>
        <p><button type="submit">${t('details_button')}</button></p>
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
  { method: 'GET', path: '/listings/:listing', handler: listingPage, signedIn: true },
  { method: 'GET', path: '/listings/:listing/picture', handler: picture, signedIn: true },
  { method: 'POST', path: '/listings/:listing/close', handler: closeListing, signedIn: true },
  { method: 'POST', path: '/listings/:listing/ask', handler: askClient, signedIn: true },
  { method: 'GET', path: '/listings/:listing/details', handler: showDetails, signedIn: true },
  { method: 'POST', path: '/listings/:listing/details', handler: saveDetails, signedIn: true },
];
