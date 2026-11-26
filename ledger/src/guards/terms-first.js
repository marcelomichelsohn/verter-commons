// Must-never 7: nobody uses the platform before accepting the terms of service.
import { GuardError } from './guard-error.js';

const RULE = 'must-never 7';
export const TERMS_PATH = '/terms';
// Signing out is not using the platform: a person who doesn't accept can still leave.
const OPEN_BEFORE_TERMS = [/^\/sign-in(\/|$)/, /^\/terms$/, /^\/sign-out$/];

export const isOpenBeforeTerms = (pathname) => OPEN_BEFORE_TERMS.some((re) => re.test(pathname));

export class TermsRequired extends GuardError {
  constructor() {
    super(RULE, 'the terms of service must be accepted first');
    this.redirectTo = TERMS_PATH;
  }
}

// For a signed-in person: throws TermsRequired (pages answer with a redirect to
// redirectTo) on every path but sign-in, sign-out and the terms page until the terms
// are accepted.
// Whether a path needs someone signed in at all is decided by the sign-in check.
export function requireTerms(person, pathname) {
  if (!person) return;
  if (isOpenBeforeTerms(pathname)) return;
  if (!person.terms_accepted_at) throw new TermsRequired();
}
