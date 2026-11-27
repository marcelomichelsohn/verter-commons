// Must-never 7: nobody uses the platform before accepting the terms of service, and
// when the terms change, nobody goes on using it before accepting them again.
import { GuardError } from './guard-error.js';

const RULE = 'must-never 7';
export const TERMS_PATH = '/terms';
// Signing out is not using the platform: a person who doesn't accept can still leave.
// Contributing isn't using the platform either (commons/rules/never-happens.md, the
// line on rule 7): anyone can contribute, with or without an account.
const OPEN_BEFORE_TERMS = [/^\/sign-in(\/|$)/, /^\/terms$/, /^\/sign-out$/, /^\/contribute(\/|$)/];

export const isOpenBeforeTerms = (pathname) => OPEN_BEFORE_TERMS.some((re) => re.test(pathname));

export class TermsRequired extends GuardError {
  constructor() {
    super(RULE, 'the terms of service must be accepted first');
    this.redirectTo = TERMS_PATH;
  }
}

// Whether this person accepted the terms as they read now.
//   currentVersion  termsVersion() from src/accounts/terms-version.js
export function acceptedCurrentTerms(person, currentVersion) {
  if (!currentVersion) throw new TypeError('the current terms version is needed');
  return Boolean(person.terms_accepted_at) && person.terms_version === currentVersion;
}

// For a signed-in person: throws TermsRequired (pages answer with a redirect to
// redirectTo) on every path but sign-in, sign-out and the terms page until the current
// version of the terms is accepted.
// Whether a path needs someone signed in at all is decided by the sign-in check.
export function requireTerms(person, pathname, currentVersion) {
  if (!person) return;
  if (isOpenBeforeTerms(pathname)) return;
  if (!acceptedCurrentTerms(person, currentVersion)) throw new TermsRequired();
}
