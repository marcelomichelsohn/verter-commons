import { describe, it, expect } from 'vitest';
import { requireTerms, TermsRequired } from '../../src/guards/terms-first.js';

const accepted = { first_name: 'Plimby', terms_accepted_at: '2026-11-21T09:00:00Z' };
const notYet = { first_name: 'Vostra', terms_accepted_at: null };

describe('must-never 7: nobody uses the platform before accepting the terms', () => {
  it('a person who accepted the terms goes anywhere', () => {
    requireTerms(accepted, '/agreements/7');
  });

  it('a person who has not can still reach sign-in, sign-out and the terms page', () => {
    requireTerms(notYet, '/sign-in');
    requireTerms(notYet, '/sign-out');
    requireTerms(notYet, '/sign-in/check');
    requireTerms(notYet, '/terms');
  });

  it('and is sent to the terms page from anywhere else', () => {
    try {
      requireTerms(notYet, '/');
      throw new Error('expected TermsRequired');
    } catch (e) {
      expect(e).toBeInstanceOf(TermsRequired);
      expect(e.redirectTo).toBe('/terms');
    }
  });
});
