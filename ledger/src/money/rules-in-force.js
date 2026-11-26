// The rules that came into force after an agreement was signed: its page lists them
// as "signed before this rule". A rule dated the same day as the signing counts as
// known at signing.
//
//   signedOn  'YYYY-MM-DD'
//   rules     the output of rules() in src/commons.js: [{ file, text, date: 'YYYY-MM-DD' }]
export function rulesInForce(signedOn, rules) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(signedOn ?? '')) throw new TypeError('signedOn must be YYYY-MM-DD');
  return rules.filter((r) => r.date > signedOn);
}
