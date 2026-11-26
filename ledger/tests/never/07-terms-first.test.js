import { describe, it, expect } from 'vitest';
import { requireTerms, TermsRequired } from '../../src/guards/terms-first.js';
import { termsVersion, termsText } from '../../src/accounts/terms-version.js';
import { sha256Hex } from '../../src/accounts/tokens.js';

const CURRENT = await termsVersion();
const accepted = { first_name: 'Plimby', terms_accepted_at: '2026-11-21T09:00:00Z', terms_version: CURRENT };
const notYet = { first_name: 'Vostra', terms_accepted_at: null, terms_version: null };
// Accepted the terms as they read before a change.
const older = { first_name: 'Quillet', terms_accepted_at: '2026-11-21T09:00:00Z', terms_version: '0123456789abcdef' };

const expectSentToTerms = (person, path) => {
  try {
    requireTerms(person, path, CURRENT);
    throw new Error('expected TermsRequired');
  } catch (e) {
    expect(e).toBeInstanceOf(TermsRequired);
    expect(e.redirectTo).toBe('/terms');
  }
};

describe('must-never 7: nobody uses the platform before accepting the terms', () => {
  it('the version is a short hash of the text the terms page shows', async () => {
    expect(CURRENT).toBe((await sha256Hex(termsText())).slice(0, 16));
    expect(CURRENT).toMatch(/^[0-9a-f]{16}$/);
  });

  it('a person who accepted the current terms goes anywhere', () => {
    requireTerms(accepted, '/agreements/7', CURRENT);
  });

  it('a person who has not can still reach sign-in, sign-out and the terms page', () => {
    for (const p of [notYet, older]) {
      requireTerms(p, '/sign-in', CURRENT);
      requireTerms(p, '/sign-out', CURRENT);
      requireTerms(p, '/sign-in/check', CURRENT);
      requireTerms(p, '/terms', CURRENT);
    }
  });

  it('and is sent to the terms page from anywhere else', () => {
    expectSentToTerms(notYet, '/');
  });

  it('a person who accepted an older version of the terms is sent to the terms page too', () => {
    expectSentToTerms(older, '/agreements/7');
    expectSentToTerms({ ...older, terms_version: null }, '/me');
  });
});
