// Turns cast.json into the SQL that loads the made-up cast into an empty ledger.
//
// Every agreement goes through the same code the site runs when a provider types one in
// (readTerms, then rowForStorage), so the loader can't write terms the form would refuse.
// The sale messages use the site's own words. Ids are fixed, so the SQL only runs on a
// database that has the schema and nothing else.
//
// realPeople: the rows of the two real accounts kept from the earlier database (Marcelo
// and the commons' admin), copied as they are. Their emails are never written in a file of
// this repository: the SQL this returns goes to a folder outside it.
//
// Run through ledger/tests/cast/load.test.js, which checks the result on a fresh database
// and, with CAST_SQL_OUT set, writes the SQL there.
import { createHash } from 'node:crypto';
import { readTerms, formValuesFromVersion, rowForStorage } from '../../ledger/src/agreements/terms-form.js';
import { words } from '../../ledger/src/commons.js';
import { formatMoney } from '../../ledger/src/pages/format.js';

const t = words('marketplace');

export const q = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new TypeError('not a number');
    return String(v);
  }
  return `'${String(v).replace(/'/g, "''")}'`;
};

const insert = (table, row) => {
  const keys = Object.keys(row);
  return `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map((k) => q(row[k])).join(', ')});`;
};

const at = (day, hh = '12:00') => `${day}T${hh}:00.000Z`;
const hash = (text) => createHash('sha256').update(text).digest('hex');
const plusDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

// The version row the form would store for a cast agreement, or the form's errors.
export function versionRowFor(a) {
  const castRow = {
    what_provider_does: a.what_provider_does, price: a.price, client_business: a.client_business,
    money_part: a.money_part, money_installments: a.money_installments, late_money_rule: a.late_money_rule,
    not_in_money_total: a.not_in_money_total, goods_unit: a.goods_unit, goods_unit_price: a.goods_unit_price,
    goods_units: a.goods_units, share_percent: a.share_percent, share_counted_on: a.share_counted_on,
    baseline: a.baseline, share_pay_day: a.share_pay_day, report_by: a.report_by, report_day: a.report_day,
    end_date: a.end_date, goal: a.goal, ends_earlier_if: a.ends_earlier_if,
    if_business_closes: a.if_business_closes, other_terms: a.other_terms,
  };
  const { row, errors } = readTerms(formValuesFromVersion(castRow), { today: a.signed_on });
  return { row, errors, stored: errors.length ? null : rowForStorage(row) };
}

export function castSql(cast, { adminEmail, realPeople }) {
  const [local, domain] = adminEmail.toLowerCase().split('@');
  const emailOf = (key) => `${local}+cast-${key}@${domain}`;
  const out = [];
  const ids = new Map(); // cast key -> person id

  // The two real accounts first, as they were.
  const marcelo = realPeople.find((p) => p.cast_key === 'marcelo');
  for (const p of realPeople) {
    const { cast_key: key, ...row } = p;
    out.push(insert('person', row));
    if (key) ids.set(key, row.id);
  }
  let nextPerson = Math.max(...realPeople.map((p) => p.id)) + 1;

  // Made-up people: providers, then clients, then the people invited to the marketplace,
  // so whoever invited someone is always written before them.
  const order = (p) => (p.roles.includes('provider') ? 0 : p.roles.includes('client') ? 1 : 2);
  const firstAgreement = new Map();
  for (const a of cast.agreements) {
    for (const k of [a.provider, a.client]) if (!firstAgreement.has(k) || a.signed_on < firstAgreement.get(k)) firstAgreement.set(k, a.signed_on);
  }
  const madeUp = cast.people.filter((p) => !p.real).sort((x, y) => order(x) - order(y));
  for (const p of madeUp) {
    const id = nextPerson++;
    ids.set(p.key, id);
    const joined = p.roles.includes('marketplace') ? '2026-10-01' : plusDays(firstAgreement.get(p.key), -2);
    out.push(insert('person', {
      id, first_name: p.first_name, last_name: p.last_name, email: emailOf(p.key),
      is_provider: p.roles.includes('provider') ? 1 : 0,
      is_client: p.roles.includes('client') ? 1 : 0,
      is_market: p.roles.includes('marketplace') ? 1 : 0,
      is_admin: 0, let_in_by: p.let_in_by ? ids.get(p.let_in_by) : null, made_up: 1,
      created_at: at(joined),
    }));
    if (p.let_in_by) {
      out.push(insert('invitation', {
        token_hash: hash(`cast-invitation-${p.key}`), email: emailOf(p.key),
        kind: p.roles.includes('client') ? 'client' : 'marketplace', invited_by: ids.get(p.let_in_by),
        created_at: at(plusDays(joined, -1)), expires_at: at(plusDays(joined, 6)), accepted_at: at(joined),
      }));
    }
  }
  if (!marcelo) throw new Error('the real account of the provider Marcelo is missing');

  // Agreements, their first version, both signatures, and what happened in them.
  const agreementId = new Map(); // nn -> id
  let nextAgreement = 1;
  let nextVersion = 1;
  for (const a of cast.agreements) {
    const v = versionRowFor(a);
    if (v.errors.length) throw new Error(`agreement ${a.nn}: ${v.errors.map((e) => `${e.key}: ${e.message}`).join('; ')}`);
    const id = nextAgreement++;
    agreementId.set(a.nn, id);
    const provider = ids.get(a.provider);
    const client = ids.get(a.client);
    out.push(insert('agreement', { id, provider_id: provider, client_id: client, signed_on: a.signed_on, created_at: at(a.signed_on, '10:00') }));
    const versionId = nextVersion++;
    out.push(insert('agreement_version', { id: versionId, agreement_id: id, version: 1, written_by: provider, written_at: at(a.signed_on, '10:00'), ...v.stored }));
    out.push(insert('signature', { version_id: versionId, person_id: provider, signed_at: at(a.signed_on, '10:05') }));
    out.push(insert('signature', { version_id: versionId, person_id: client, signed_at: at(a.signed_on, '15:00') }));
    const r = a.records;
    const entry = (kind, on, amount, units) => out.push(insert('entry', {
      agreement_id: id, kind, amount, units, on_date: on, entered_by: provider, entered_at: at(on, '18:00'),
    }));
    for (const x of r.installments) entry('money installment', x.on, x.amount, null);
    for (const x of r.share_payments) entry('revenue-share payment', x.on, x.amount, null);
    for (const x of r.units) entry(x.kind, x.on, null, x.units);
    for (const x of r.reports) {
      out.push(insert('report', {
        agreement_id: id, period: x.period, revenue: x.revenue, costs: null, taxes: null, net_profit: null,
        uploaded_by: a.report_by === 'the provider' ? provider : client, uploaded_at: at(x.sent_on, '09:00'),
      }));
    }
  }

  // Listings, sales (with their voucher, the line in the agreement and the two messages),
  // impressions and contributions.
  const listingId = new Map();
  const saleId = new Map();
  let nextListing = 1;
  let nextSale = 1;
  const byKey = new Map(cast.people.map((p) => [p.key, p]));
  for (const l of cast.listings) {
    const a = cast.agreements.find((x) => x.nn === l.agreement);
    const id = nextListing++;
    listingId.set(l.id, id);
    out.push(insert('listing', {
      id, agreement_id: agreementId.get(l.agreement), seller_id: ids.get(l.seller), description: l.description,
      price: l.price, picture_key: l.picture ? `free:${l.picture}` : null, picture_source: l.picture ? 'free' : null,
      units_listed: l.units_listed, units_left: l.units_left, created_at: at(l.created_on, '11:00'),
    }));
    for (const s of cast.sales.filter((x) => x.listing === l.id)) {
      const sid = nextSale++;
      saleId.set(s.id, sid);
      const buyer = byKey.get(s.buyer);
      const seller = byKey.get(l.seller);
      const client = byKey.get(a.client);
      const code = hash(`cast-voucher-${s.id}`).slice(0, 10).toUpperCase();
      const total = formatMoney(s.price, { LEDGER_CURRENCY: 'BRL' });
      out.push(insert('sale', {
        id: sid, listing_id: id, buyer_id: ids.get(s.buyer), units: s.units, price: s.price, five_percent: 0,
        payment_method: 'card', payment_reference: null, add_five_percent: s.five_percent ? 1 : 0, sold_at: at(s.sold_on, '14:00'),
      }));
      out.push(insert('entry', {
        agreement_id: agreementId.get(l.agreement), kind: 'sale', amount: s.price, units: s.units, sale_id: sid,
        on_date: s.sold_on, entered_by: ids.get(s.buyer), entered_at: at(s.sold_on, '14:00'),
      }));
      out.push(insert('voucher', { sale_id: sid, code, redeemed_at: s.redeemed_on ? at(s.redeemed_on, '16:00') : null }));
      out.push(insert('message', {
        to_id: ids.get(l.seller), from_id: null, about: 'sale', about_sale_id: sid, sent_at: at(s.sold_on, '14:00'),
        read_at: at(s.sold_on, '20:00'),
        text: t('sale_message_seller', { buyer: buyer.first_name, units: s.units, description: l.description, total }),
      }));
      out.push(insert('message', {
        to_id: ids.get(a.client), from_id: null, about: 'sale', about_sale_id: sid, sent_at: at(s.sold_on, '14:00'),
        read_at: at(s.sold_on, '20:00'),
        text: t('sale_message_client', { buyer: buyer.first_name, units: s.units, description: l.description, seller: seller.first_name, code }),
      }));
      if (!client) throw new Error(`sale ${s.id}: the agreement's client is missing`);
    }
  }
  for (const im of cast.impressions) {
    out.push(insert('impression', {
      about_person_id: ids.get(im.about), by_person_id: ids.get(im.by), sale_id: saleId.get(im.sale), text: im.text,
      created_at: at(cast.sales.find((s) => s.id === im.sale).redeemed_on, '19:00'),
    }));
  }
  for (const c of cast.contributions) {
    out.push(insert('contribution', {
      person_id: ids.get(c.by), kind: c.kind, amount: c.amount, sale_id: c.sale ? saleId.get(c.sale) : null,
      test_mode: 1, payment_reference: null, made_at: at(c.on, '15:00'),
    }));
  }
  return { sql: out, ids, agreementId, listingId, saleId };
}
