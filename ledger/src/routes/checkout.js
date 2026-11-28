// Buying a listing: the buyer pays by card on Stripe's page (test mode), and a
// confirmed payment writes, once, the sale, the entry in the agreement, the voucher and
// the messages to the seller and to the client who delivers. The 5% for the commons is
// a payment of its own, made right after, never taken out of the price.
import { words } from '../commons.js';
import { paymentPlan, assertStraightToSeller, fivePercentOf, personNameText } from '../guards/index.js';
import { html, say, name } from '../pages/html.js';
import {
  button, toggle, alert, steps, crumbs, card, cards, initialsOf, empty,
} from '../pages/parts.js';
import { plate, fig } from '../agreements/page.js';
import { marketTabs, group } from '../marketplace/page-parts.js';
import { page, redirect, notFound } from '../pages/layout.js';
import { field, readForm } from '../pages/form.js';
import { formatMoney, formatDate, today } from '../pages/format.js';
import { randomToken } from '../accounts/tokens.js';
import { findById } from '../accounts/people.js';
import {
  inMarketplace, findListing, withRealPerson, availableUnits, idFrom, OPEN_HOLD,
} from '../marketplace/listings.js';
import { listingPage } from './marketplace.js';
import { findSale, messageForm, impressionForm } from './after-sale.js';
import { recordContribution, recordMonthlyRenewal } from './contribute.js';
import { mailIsSetUp, sendMail, MailError } from '../mail.js';
import {
  cardsAreSetUp, createPaymentPage, readPaymentPage, closePaymentPage, readWebhook, PaymentError, WEBHOOK_PATH,
} from '../stripe.js';

const t = words('marketplace');
const common = words('common');

// Stripe keeps a payment page open for at least 30 minutes; the hold lasts as long.
const HOLD_MINUTES = 31;
// During the alpha every test payment lands in one test account
// (commons/rules/never-happens.md, the line on rule 3).
const ALPHA_ACCOUNT = 'the one test account';

const money = (ctx, cents) => formatMoney(cents, ctx.env);

// ---------- the box on a listing's page ----------

export function buyBox(ctx, found, { available, values = {}, error = null }) {
  const { listing: l } = found;
  const box = (body) => group(t('buy_caps'), body, { attrs: html` id="buy-box"` });
  if (ctx.person.id === l.seller_id) return box(html`<p>${say(t, 'buy_own')}</p>`);
  if (!cardsAreSetUp(ctx.env)) return box(html`<p>${say(t, 'buy_not_set_up')}</p>`);
  if (available < 1) return box(html`<p>${say(t, 'buy_none_now')}</p>`);
  return box(html`<form method="post" action="/listings/${l.id}/buy" id="buy">
    ${error ? html`<p class="error" role="alert">${error}</p>` : ''}
    <p>${field({ name: 'units', label: t('buy_units_label'), value: values.units ?? '1', inputmode: 'numeric' })}</p>
    ${toggle(html`<input type="checkbox" class="k sw" role="switch" name="five"${values.five ? html` checked` : ''}>`, say(t, 'buy_five_label'))}
    ${alert('info', say(t, 'buy_test_caps'), say(t, 'buy_test_card'))}
    <div class="actions">${button(t('buy_button'))}</div>
  </form>`);
}

// ---------- starting to pay ----------

async function buy(ctx) {
  const found = inMarketplace(ctx.person) ? await findListing(ctx.db, ctx.params.listing) : null;
  if (!found) return notFound(ctx);
  const { listing: l } = found;
  const values = await readForm(ctx.request);
  const refuse = (error, status = 400) => listingPage(ctx, { values, error, status });
  if (l.closed_at) return refuse(t('error_closed'), 409);
  if (withRealPerson(found)) return refuse(t('listing_buying_closed'), 409);
  if (ctx.person.id === l.seller_id) return refuse(t('buy_own'), 409);
  if (!cardsAreSetUp(ctx.env)) return refuse(t('buy_not_set_up'), 503);
  const units = /^\d+$/.test(values.units ?? '') ? Number(values.units) : 0;
  if (!Number.isSafeInteger(units) || units < 1) return refuse(t('error_buy_units'));
  const price = units * l.price;
  const addFive = values.five ? 1 : 0;

  // Must-never 3: the whole price is one charge, nothing taken out of it or routed
  // elsewhere; the 5%, if chosen, is its own charge.
  assertStraightToSeller(paymentPlan({ price, sellerAccount: ALPHA_ACCOUNT, commonsAccount: ALPHA_ACCOUNT }, { addFivePercent: Boolean(addFive) }));

  // The hold is written only if the units are still free, in one statement, so two
  // buyers can't both take the last one.
  const expires = new Date(Date.now() + HOLD_MINUTES * 60_000);
  const held = await ctx.db.prepare(
    `INSERT INTO hold (listing_id, buyer_id, units, price, add_five_percent, expires_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6
      WHERE (SELECT units_left FROM listing WHERE id = ?1 AND closed_at IS NULL)
            - COALESCE((SELECT SUM(h.units) FROM hold h WHERE h.listing_id = ?1 AND ${OPEN_HOLD}), 0) >= ?3`,
  ).bind(l.id, ctx.person.id, units, price, addFive, expires.toISOString()).run();
  if (held.meta.changes !== 1) {
    const available = await availableUnits(ctx.db, l);
    return refuse(available > 0 ? t('error_buy_available', { available }) : t('buy_none_now'), 409);
  }
  const holdId = held.meta.last_row_id;

  let session;
  try {
    session = await createPaymentPage(ctx.env, {
      name: l.description,
      unitAmount: l.price,
      quantity: units,
      currency: ctx.env.LEDGER_CURRENCY || 'BRL',
      successUrl: `${ctx.url.origin}/checkout/${holdId}/done`,
      cancelUrl: `${ctx.url.origin}/checkout/${holdId}/cancel`,
      metadata: { kind: 'sale', hold: holdId },
      expiresAt: expires,
    });
  } catch (e) {
    if (!(e instanceof PaymentError)) throw e;
    await release(ctx.db, holdId);
    return refuse(t('error_buy_page'), 502);
  }
  await ctx.db.prepare('UPDATE hold SET payment_session = ? WHERE id = ?').bind(session.id, holdId).run();
  return redirect(session.url);
}

const release = (db, holdId) => db.prepare(
  "UPDATE hold SET released_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND sale_id IS NULL AND released_at IS NULL",
).bind(holdId).run();

// ---------- a confirmed payment ----------

// Writes everything a sale writes, once. The sale's payment reference is unique, so if
// the same confirmation arrives twice (Stripe repeats the ones it isn't sure arrived, and
// the buyer's own return can race it), the second batch fails as a whole and nothing is
// written twice. Returns the sale's id, or null when the payment isn't a paid sale of ours.
export async function recordSale(env, db, session, origin) {
  if (session?.payment_status !== 'paid' || session.metadata?.kind !== 'sale') return null;
  const hold = await db.prepare('SELECT * FROM hold WHERE id = ? AND payment_session = ?').bind(idFrom(session.metadata.hold), session.id).first();
  if (!hold) return null;
  if (hold.sale_id) return hold.sale_id;
  // What was paid must be what the hold was for.
  if (session.amount_total !== hold.price) return null;
  const found = await findListing(db, hold.listing_id);
  // A hold that was given up or ran out no longer keeps its units. If they are still
  // free the sale goes through; if not, nothing is written and the hold keeps the moment,
  // so the payment can be returned.
  const stillHeld = !hold.released_at && hold.expires_at > new Date().toISOString();
  if (!stillHeld) {
    const free = found.listing.closed_at ? 0 : await availableUnits(db, found.listing);
    if (free < hold.units) {
      await markLate(db, hold.id);
      return null;
    }
  }
  const buyer = await findById(db, hold.buyer_id);
  const { listing: l, seller, client, agreement } = found;
  const code = randomToken().replace(/[^A-Za-z0-9]/g, '').slice(0, 10).toUpperCase();
  const total = formatMoney(hold.price, env);
  const SALE = '(SELECT id FROM sale WHERE payment_reference = ?)';
  const sellerText = t('sale_message_seller', { buyer: personNameText(buyer), units: hold.units, description: l.description, total });
  const clientText = t('sale_message_client', {
    buyer: personNameText(buyer), units: hold.units, description: l.description, seller: personNameText(seller), code,
  });
  try {
    await db.batch([
      db.prepare("INSERT INTO sale (listing_id, buyer_id, units, price, payment_method, payment_reference, add_five_percent) VALUES (?, ?, ?, ?, 'card', ?, ?)")
        .bind(l.id, buyer.id, hold.units, hold.price, session.id, hold.add_five_percent),
      db.prepare(`INSERT INTO entry (agreement_id, kind, amount, units, sale_id, on_date, entered_by) VALUES (?, 'sale', ?, ?, ${SALE}, ?, ?)`)
        .bind(agreement.id, hold.price, hold.units, session.id, today(env), buyer.id),
      db.prepare('UPDATE listing SET units_left = units_left - ? WHERE id = ?').bind(hold.units, l.id),
      db.prepare(`INSERT INTO voucher (sale_id, code) VALUES (${SALE}, ?)`).bind(session.id, code),
      db.prepare(`UPDATE hold SET sale_id = ${SALE} WHERE id = ?`).bind(session.id, hold.id),
      db.prepare(`INSERT INTO message (to_id, from_id, about, about_sale_id, text) VALUES (?, NULL, 'sale', ${SALE}, ?)`).bind(seller.id, session.id, sellerText),
      db.prepare(`INSERT INTO message (to_id, from_id, about, about_sale_id, text) VALUES (?, NULL, 'sale', ${SALE}, ?)`).bind(client.id, session.id, clientText),
    ]);
  } catch (e) {
    // Someone else wrote this same payment a moment ago: theirs stands.
    const written = await db.prepare('SELECT id FROM sale WHERE payment_reference = ?').bind(session.id).first();
    if (written) return written.id;
    // The units went while this was being written: nothing was kept, and the hold says so.
    const now = await db.prepare('SELECT units_left, closed_at FROM listing WHERE id = ?').bind(l.id).first();
    if (now.closed_at || now.units_left < hold.units) { await markLate(db, hold.id); return null; }
    throw e;
  }
  const sale = await db.prepare('SELECT id FROM sale WHERE payment_reference = ?').bind(session.id).first();

  // The messages in the system are the record; emails go when email is set up.
  if (mailIsSetUp(env)) {
    const mails = [
      { to: seller.email, subject: t('sale_email_subject'), text: sellerText },
      { to: client.email, subject: t('deliver_email_subject'), text: clientText },
      {
        to: buyer.email,
        subject: t('voucher_email_subject'),
        text: t('voucher_email', { units: hold.units, description: l.description, total, code, link: `${origin}/purchases/${sale.id}` }),
      },
    ];
    for (const m of mails) {
      try { await sendMail(env, m); } catch (e) { if (!(e instanceof MailError)) throw e; }
    }
  }
  return sale.id;
}

const markLate = (db, holdId) => db.prepare(
  "UPDATE hold SET paid_without_units_at = COALESCE(paid_without_units_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) WHERE id = ?",
).bind(holdId).run();

// The 5% a buyer chose to add: a contribution, once per payment. If the same sale's 5%
// is somehow paid a second time, the second one is kept as a plain contribution.
export async function recordFivePercent(db, session) {
  if (session?.payment_status !== 'paid' || session.metadata?.kind !== 'five percent') return null;
  const sale = await db.prepare('SELECT * FROM sale WHERE id = ?').bind(idFrom(session.metadata.sale)).first();
  if (!sale || session.amount_total !== fivePercentOf(sale.price)) return null;
  const already = await db.prepare("SELECT payment_reference FROM contribution WHERE sale_id = ? AND kind = 'five percent'").bind(sale.id).first();
  const again = already && already.payment_reference !== session.id;
  await db.prepare(
    'INSERT INTO contribution (person_id, kind, amount, sale_id, payment_reference) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING',
  ).bind(sale.buyer_id, again ? 'one-off' : 'five percent', session.amount_total, again ? null : sale.id, session.id).run();
  return sale.id;
}

// ---------- coming back from the payment page ----------

const myHold = async (ctx) => {
  const id = idFrom(ctx.params.hold);
  const hold = id === null ? null : await ctx.db.prepare('SELECT * FROM hold WHERE id = ?').bind(id).first();
  return hold && hold.buyer_id === ctx.person.id ? hold : null;
};

async function done(ctx) {
  const hold = await myHold(ctx);
  if (!hold) return notFound(ctx);
  let saleId = hold.sale_id;
  // The confirmation may not have arrived yet: ask the payment service once.
  if (!saleId && hold.payment_session && cardsAreSetUp(ctx.env)) {
    try {
      saleId = await recordSale(ctx.env, ctx.db, await readPaymentPage(ctx.env, hold.payment_session), ctx.url.origin);
    } catch (e) {
      if (!(e instanceof PaymentError)) throw e;
    }
  }
  if (saleId) return redirect(`/purchases/${saleId}`);
  const late = (await ctx.db.prepare('SELECT paid_without_units_at FROM hold WHERE id = ?').bind(hold.id).first()).paid_without_units_at;
  return page(ctx, { title: t('purchase_title'), status: late ? 409 : 200, body: html`<p>${say(t, late ? 'purchase_late' : 'purchase_waiting')}</p>` });
}

async function cancel(ctx) {
  const hold = await myHold(ctx);
  if (!hold) return notFound(ctx);
  if (hold.sale_id) return redirect(`/purchases/${hold.sale_id}`);
  // The payment page is closed first, so it can't be paid after the units are given back.
  // If it can't be closed (it was paid in the meantime), the payment stands.
  if (hold.payment_session && cardsAreSetUp(ctx.env)) {
    try {
      await closePaymentPage(ctx.env, hold.payment_session);
    } catch (e) {
      if (!(e instanceof PaymentError)) throw e;
      return done(ctx);
    }
  }
  await release(ctx.db, hold.id);
  ctx.params.listing = String(hold.listing_id);
  return listingPage(ctx, { notice: say(t, 'purchase_cancelled') });
}

// ---------- the voucher ----------

async function mySale(ctx) {
  const id = idFrom(ctx.params.sale);
  if (id === null) return null;
  const sale = await ctx.db.prepare(
    `SELECT s.*, l.description, l.seller_id, v.code, v.redeemed_at FROM sale s
       JOIN listing l ON l.id = s.listing_id JOIN voucher v ON v.sale_id = s.id
      WHERE s.id = ? AND s.buyer_id = ?`,
  ).bind(id, ctx.person.id).first();
  return sale ?? null;
}

const fivePaid = (db, saleId) => db.prepare("SELECT amount FROM contribution WHERE sale_id = ? AND kind = 'five percent'").bind(saleId).first();

async function purchase(ctx) {
  const sale = await mySale(ctx);
  if (!sale) return notFound(ctx);
  const seller = await findById(ctx.db, sale.seller_id);
  const five = await fivePaid(ctx.db, sale.id);
  const delivered = Boolean(sale.redeemed_at);
  const sellerCard = card({
    initials: initialsOf(seller.first_name),
    name: name(seller),
    sub: t('seller_caps'),
    text: html`<a href="/people/${seller.id}/impressions">${say(t, 'impressions_link', { name: name(seller) })}</a>`,
    attrs: html` data-seller="${seller.id}"`,
  });
  const fiveBox = five || (sale.add_five_percent === 1 && cardsAreSetUp(ctx.env)) ? group(t('five_line_name'), five
    ? html`<p>${say(t, 'five_paid', { amount: money(ctx, five.amount) })}</p>`
    : html`<p>${say(t, 'five_offer', { amount: money(ctx, fivePercentOf(sale.price)) })}</p>
      <form method="post" class="only-button" action="/purchases/${sale.id}/five">${button(t('five_button'), { look: 'bark', small: true })}</form>`) : '';
  return page(ctx, {
    title: t('purchase_title'),
    above: crumbs([['/purchases', say(t, 'purchases_title')], [null, sale.description]], common('not_found_crumbs')),
    body: html`${steps([
      { words: say(t, 'step_paid'), state: 'done' },
      { words: say(t, 'step_delivered'), state: delivered ? 'done' : 'cur' },
    ], t('steps_label'))}
      <p class="vc-under-steps">${delivered ? say(t, 'purchase_delivered', { date: formatDate(sale.redeemed_at, ctx.env) }) : say(t, 'purchase_not_delivered')}</p>
      ${alert('success', say(t, 'purchase_code', { code: html`<span class="vc-code" data-code="${sale.code}">${sale.code}</span>` }), say(t, 'purchase_code_help'))}
      <div class="vc-pair">
        <div class="vc-plates one">${plate('purchase', sale.description, [
          fig('purchase.units', t('buy_units_label'), String(sale.units)),
          fig('purchase.date', t('fig_paid_on'), formatDate(sale.sold_at, ctx.env)),
          fig('purchase.total', t('fig_total'), money(ctx, sale.price), { lead: true }),
        ])}</div>
        <div class="vc-market-cards one">${cards([sellerCard])}</div>
      </div>
      ${ctx.person.id === seller.id ? '' : group(t('messages_title'), messageForm(sale.id, seller, { label: say(t, 'purchase_write_seller', { name: name(seller) }) }))}
      ${await impressionForm(ctx, await findSale(ctx.db, sale.id))}
      ${fiveBox}`,
  });
}

// One row per purchase: what, how many, who sold it, when, and whether it was delivered.
async function purchases(ctx) {
  const { results } = await ctx.db.prepare(
    `SELECT s.id, s.units, s.sold_at, l.description, l.seller_id, v.redeemed_at FROM sale s
       JOIN listing l ON l.id = s.listing_id JOIN voucher v ON v.sale_id = s.id
      WHERE s.buyer_id = ? ORDER BY s.id DESC`,
  ).bind(ctx.person.id).all();
  const rows = [];
  for (const s of results) {
    const seller = await findById(ctx.db, s.seller_id);
    rows.push(html`<tr data-sale="${s.id}"><td><a href="/purchases/${s.id}">${s.description}</a></td>
      <td class="n" data-label="${t('buy_units_label')}">${String(s.units)}</td>
      <td data-label="${t('seller_caps')}">${name(seller)}</td>
      <td data-label="${t('col_when')}">${formatDate(s.sold_at, ctx.env)}</td>
      <td data-label="${t('col_state')}"><span class="vc-tag${s.redeemed_at ? ' done' : ''}">${s.redeemed_at ? t('tag_delivered', { date: formatDate(s.redeemed_at, ctx.env) }) : t('tag_waiting')}</span></td>
      <td class="vc-step"><a class="vc-msg" href="/messages#sale-${s.id}-${seller.id}">${say(t, 'messages_title')}</a></td></tr>`);
  }
  return page(ctx, {
    title: t('purchases_title'),
    wide: true,
    body: html`${marketTabs(ctx, 'purchases')}
      ${rows.length === 0 ? empty(say(t, 'purchases_none'), '') : html`<div class="vc-scroll"><table class="tbl vc-table wide stack vc-market-table" data-table="purchases">
        <thead><tr><th scope="col">${t('col_what')}</th><th scope="col" class="n">${t('buy_units_label')}</th><th scope="col">${t('seller_caps')}</th><th scope="col">${t('col_when')}</th><th scope="col">${t('col_state')}</th><th scope="col"><span class="vc-hide">${t('messages_title')}</span></th></tr></thead>
        <tbody>${rows}</tbody></table></div>`}`,
  });
}

// ---------- the 5%, as its own payment ----------

async function payFive(ctx) {
  const sale = await mySale(ctx);
  if (!sale || sale.add_five_percent !== 1 || await fivePaid(ctx.db, sale.id)) return notFound(ctx);
  const amount = fivePercentOf(sale.price);
  if (amount < 1 || !cardsAreSetUp(ctx.env)) return redirect(`/purchases/${sale.id}`);
  let session;
  try {
    session = await createPaymentPage(ctx.env, {
      name: t('five_line_name'),
      unitAmount: amount,
      quantity: 1,
      currency: ctx.env.LEDGER_CURRENCY || 'BRL',
      successUrl: `${ctx.url.origin}/purchases/${sale.id}/five/done?page={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${ctx.url.origin}/purchases/${sale.id}`,
      metadata: { kind: 'five percent', sale: sale.id },
      expiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000),
    });
  } catch (e) {
    if (!(e instanceof PaymentError)) throw e;
    return page(ctx, { title: t('purchase_title'), status: 502, body: html`<p class="error" role="alert">${say(t, 'error_buy_page')}</p>` });
  }
  return redirect(session.url);
}

async function fiveDone(ctx) {
  const sale = await mySale(ctx);
  if (!sale) return notFound(ctx);
  const pageId = ctx.url.searchParams.get('page');
  if (pageId && cardsAreSetUp(ctx.env)) {
    try {
      const session = await readPaymentPage(ctx.env, pageId);
      if (idFrom(session.metadata?.sale) === sale.id) await recordFivePercent(ctx.db, session);
    } catch (e) {
      if (!(e instanceof PaymentError)) throw e;
    }
  }
  return redirect(`/purchases/${sale.id}`);
}

// ---------- what Stripe tells this Worker ----------

// Not a form from a page: the signature is the check (src/index.js lets this one path
// in without this site's Origin). Anything unsigned gets the not-found page.
async function webhook(ctx) {
  const payload = await ctx.request.text();
  const event = await readWebhook(ctx.env, payload, ctx.request.headers.get('Stripe-Signature'));
  if (!event) return notFound(ctx);
  const session = event.data?.object;
  if (event.type === 'checkout.session.completed') {
    await recordSale(ctx.env, ctx.db, session, ctx.url.origin);
    await recordFivePercent(ctx.db, session);
    await recordContribution(ctx.db, session);
  } else if (event.type === 'checkout.session.expired' && session?.metadata?.kind === 'sale') {
    const holdId = idFrom(session.metadata.hold);
    if (holdId !== null) await ctx.db.prepare(
      "UPDATE hold SET released_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND payment_session = ? AND sale_id IS NULL AND released_at IS NULL",
    ).bind(holdId, session.id).run();
  }
  if (event.type === 'invoice.paid') await recordMonthlyRenewal(ctx.db, session);
  return new Response('ok');
}

export const routes = [
  { method: 'POST', path: '/listings/:listing/buy', handler: buy, signedIn: true },
  { method: 'GET', path: '/checkout/:hold/done', handler: done, signedIn: true },
  { method: 'GET', path: '/checkout/:hold/cancel', handler: cancel, signedIn: true },
  { method: 'GET', path: '/purchases', handler: purchases, signedIn: true },
  { method: 'GET', path: '/purchases/:sale', handler: purchase, signedIn: true },
  { method: 'POST', path: '/purchases/:sale/five', handler: payFive, signedIn: true },
  { method: 'GET', path: '/purchases/:sale/five/done', handler: fiveDone, signedIn: true },
  { method: 'POST', path: WEBHOOK_PATH, handler: webhook },
];
