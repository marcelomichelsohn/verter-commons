// Agreements through the pages, for tests: a provider and the client they invited, and
// the terms form filled in. Names and amounts are made up.
import { browser, signUpAndIn, tokenOf } from './worker.js';
import { findByEmail } from '../../src/accounts/people.js';

let n = 0;

// A provider signs up and invites a client, who joins and accepts the terms.
// Returns { provider, client } browsers and { providerId, clientId }.
export async function providerAndClient(env, log, { providerFirst = 'Plimby', clientFirst = 'Vostra' } = {}) {
  n += 1;
  const providerEmail = `provider${n}@example.test`;
  const clientEmail = `client${n}@example.test`;
  const provider = await signUpAndIn(env, log, { first: providerFirst, last: 'Ploffington', email: providerEmail });
  await provider.post('/invite', { email: clientEmail, kind: 'client' });
  const client = browser(env);
  await client.post('/invitation', { token: tokenOf(log.linkFor(clientEmail)), first_name: clientFirst, last_name: 'Grumblewick' });
  await client.post('/terms');
  const providerId = (await findByEmail(env.DB, providerEmail)).id;
  const clientId = (await findByEmail(env.DB, clientEmail)).id;
  return { provider, client, providerId, clientId, providerEmail, clientEmail };
}

// A complete terms form: money in installments; what is left (6,720.00) with about 23.5%
// added comes to 8,302.00, paid in 66 jars at 47.00 (3,102.00) and a revenue share of
// 5,200.00. Override any line; '' empties it.
export function termsForm(changes = {}) {
  return {
    what_provider_does: 'A booking page and a price list.',
    price: '8,400.00',
    client_business: 'Everything the workshop sells.',
    money_part: '1,680.00',
    money_installments_amount_0: '560.00', money_installments_due_0: '2026-12-05',
    money_installments_amount_1: '560.00', money_installments_due_1: '2027-01-05',
    money_installments_amount_2: '560.00', money_installments_due_2: '2027-02-05',
    late_money_rule: 'Pay later plus 1% a month, or move it into revenue share.',
    not_in_money_total: '8,302.00',
    pays_goods: 'on',
    pays_share: 'on',
    share_percent: '20',
    share_counted_on: 'revenue',
    baseline: '11,300.00',
    share_pay_day: '15',
    goods_unit: 'a jar of moonberry jam',
    goods_units: '66',
    goods_unit_price: '47.00',
    report_by: 'the client',
    report_day: '10',
    goal: '',
    end_date: '2027-07-01',
    ends_earlier_if: '',
    if_business_closes: 'The money part stays owed.',
    other_terms: '',
    ...changes,
  };
}

// The agreement's id from the redirect after writing it.
export const idFrom = (res) => Number((res.headers.get('Location') || '').match(/^\/agreements\/(\d+)/)?.[1]);

export async function writeAgreement(providerBrowser, clientId, changes = {}) {
  const res = await providerBrowser.post('/agreements', { client_id: String(clientId), ...termsForm(changes) });
  if (res.status !== 303) throw new Error(`writing the agreement answered ${res.status}`);
  return idFrom(res);
}

// The id of the version waiting for signatures, read from the sign button on the page.
export async function waitingVersionId(b, agreementId) {
  const html = await (await b.get(`/agreements/${agreementId}`)).text();
  const m = html.match(/action="\/agreements\/\d+\/sign">[\s\S]*?name="version_id" value="(\d+)"/);
  if (!m) throw new Error('no sign button on the page');
  return m[1];
}

export async function sign(b, agreementId) {
  return b.post(`/agreements/${agreementId}/sign`, { version_id: await waitingVersionId(b, agreementId) });
}

// Writes an agreement and both sign it. Returns its id.
export async function agreementInForce(parties, changes = {}) {
  const id = await writeAgreement(parties.provider, parties.clientId, changes);
  await sign(parties.provider, id);
  await sign(parties.client, id);
  return id;
}

// The text between a section's opening tag and its end, to look at one part of the page.
export function section(html, id) {
  const start = html.indexOf(`<section id="${id}">`);
  if (start < 0) return '';
  return html.slice(start, html.indexOf('</section>', start));
}

// The terms form as multipart, with an original attached (for an agreement signed
// outside the system). original: { bytes, name, type } or null.
export function formWithOriginal(clientId, changes = {}, original = { bytes: 'made-up original', name: 'original.pdf', type: 'application/pdf' }) {
  const fd = new FormData();
  fd.append('client_id', String(clientId));
  for (const [k, v] of Object.entries(termsForm(changes))) fd.append(k, v);
  if (original) fd.append('original', new File([original.bytes], original.name, { type: original.type }));
  return fd;
}

// An agreement with something behind every route: signed outside the system with its
// original, in force, a change waiting, an entry and a report. Returns its id.
export async function agreementWithEverything(parties) {
  const res = await parties.provider.post('/agreements', formWithOriginal(parties.clientId, { signed_outside_on: '2026-10-14' }));
  const id = idFrom(res);
  await sign(parties.provider, id);
  await sign(parties.client, id);
  await parties.client.post(`/agreements/${id}/payments`, { kind: 'money installment', amount: '560.00', on_date: '2026-11-05' });
  await parties.client.post(`/agreements/${id}/reports`, { period: '2026-10', figure: '13,300.00' });
  await parties.provider.post(`/agreements/${id}/change`, termsForm({ goods_units: '70' }));
  return id;
}

// The figures on the paid-so-far plates, as { 'money.paid': 'R$ 0.00', 'goods.left': '9', ... }
// (data-fig marks each one), and the installments as [{ due, amount, status }].
export function figures(html) {
  const out = {};
  for (const m of html.matchAll(/data-fig="([a-z0-9.-]+)"><dt>[^<]*<\/dt><dd>([^<]*)<\/dd>/g)) out[m[1]] = m[2];
  return out;
}
export function installmentRows(html) {
  return [...html.matchAll(/<tr data-installment="[^"]+"><td>([^<]*)<\/td><td class="n">([^<]*)<\/td>\s*<td><span class="vc-tag[^"]*">([^<]*)<\/span>/g)]
    .map((m) => ({ due: m[1], amount: m[2], status: m[3] }));
}

// A version's changes, as { key: { was, becomes } } (data-change marks each row).
export function changes(html) {
  const out = {};
  for (const m of html.matchAll(/<tr data-change="([a-z_]+)"><td>[^]*?<\/td>\s*<td>([^<]*)<\/td><td class="new">([^<]*)<\/td>/g)) out[m[1]] = { was: m[2], becomes: m[3] };
  return out;
}
// The recorded lines, as [{ day, what, figure }] (data-entry marks each row; crossed-out ones left out).
export function entryRowsOf(html) {
  return [...html.matchAll(/<tr data-entry="\d+"><td>([^<]*)<\/td><td>([^<]*)<\/td><td class="n">([^<]*)<\/td><td>([^]*?)<br>/g)]
    .map((m) => ({ day: m[1], what: m[2], figure: m[3], by: m[4].replace(/<[^>]+>/g, '').trim() }));
}
