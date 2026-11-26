// Made-up people and agreements for tests. Names and amounts are invented.
import { versionDiff } from '../../src/money/version-diff.js';
import { termsVersion } from '../../src/accounts/terms-version.js';

export async function insert(db, table, row) {
  const keys = Object.keys(row);
  const res = await db.prepare(
    `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
  ).bind(...keys.map((k) => row[k])).run();
  return res.meta.last_row_id;
}

let n = 0;
export async function person(db, fields) {
  n += 1;
  return insert(db, 'person', {
    email: `person${n}@example.test`,
    terms_accepted_at: '2026-11-21T09:00:00Z',
    terms_version: await termsVersion(),
    made_up: 1,
    ...fields,
  });
}

export const VERSION_ONE = {
  what_provider_does: 'A booking page and a price list.',
  price: 840000,
  client_business: 'Everything the workshop sells.',
  money_part: 168000,
  money_installments: JSON.stringify([
    { amount: 56000, due: '2026-12-05' },
    { amount: 56000, due: '2027-01-05' },
    { amount: 56000, due: '2027-02-05' },
  ]),
  late_money_rule: 'Pay later plus 1% a month, or move it into revenue share.',
  added_percent: 25,
  share_percent: 20,
  share_counted_on: 'revenue',
  baseline: 1130000,
  share_cap: 520000,
  share_months: null,
  share_pay_day: 15,
  goods_unit: 'a jar of moonberry jam',
  goods_units: 66,
  goods_unit_price: 4700,
  report_day: 10,
  monthly_fee: 6900,
  fee_covers: 'Hosting and the domain.',
  fee_from: '2026-12-01',
  fee_until: '2027-07-01',
  goal: null,
  end_date: '2027-07-01',
  ends_earlier_if: null,
  if_business_closes: 'The money part stays owed.',
  other_terms: null,
};

// Two people, an agreement and its first version signed by both.
//   madeUp: whether both people are made up
export async function seedAgreement(db, { madeUp = true, provider = {}, client = {} } = {}) {
  const m = madeUp ? 1 : 0;
  const providerId = await person(db, { first_name: 'Plimby', last_name: 'Ploffington', is_provider: 1, made_up: m, ...provider });
  const clientId = await person(db, { first_name: 'Vostra', last_name: 'Grumblewick', is_client: 1, made_up: m, ...client });
  const agreementId = await insert(db, 'agreement', { provider_id: providerId, client_id: clientId, signed_on: '2026-11-22' });
  const v1 = await insert(db, 'agreement_version', { agreement_id: agreementId, version: 1, written_by: providerId, ...VERSION_ONE });
  await insert(db, 'signature', { version_id: v1, person_id: providerId });
  await insert(db, 'signature', { version_id: v1, person_id: clientId });
  return { providerId, clientId, agreementId, v1 };
}

// A new version with its diff from the previous one; signed by whoever is listed.
export async function amend(db, { agreementId, version, writtenBy, previous, changes, signers }) {
  const next = { ...previous, ...changes };
  const diff = versionDiff(previous, next);
  const id = await insert(db, 'agreement_version', {
    agreement_id: agreementId, version, written_by: writtenBy, diff: JSON.stringify(diff), ...next,
  });
  for (const s of signers) await insert(db, 'signature', { version_id: id, person_id: s });
  return { id, row: next };
}

export async function admin(db) {
  return person(db, { first_name: 'Teglin', last_name: 'Snorkelby', is_admin: 1, made_up: 1 });
}
