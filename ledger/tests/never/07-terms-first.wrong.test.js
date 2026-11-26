import { describe, it, expect } from 'vitest';
import { requireTerms } from '../../src/guards/terms-first.js';
import { termsVersion } from '../../src/accounts/terms-version.js';

const CURRENT = await termsVersion();

describe('wrong case, must-never 7', () => {
  it('a person without the terms opening their agreements', () => {
    const person = { first_name: 'Vostra', terms_accepted_at: null, terms_version: null };
    expect(() => requireTerms(person, '/agreements', CURRENT)).not.toThrow();
  });

  // A guard that looks only at terms_accepted_at lets this person through.
  it('a person who accepted an older version of the terms opening their agreements', () => {
    const person = { first_name: 'Quillet', terms_accepted_at: '2026-11-21T09:00:00Z', terms_version: '0123456789abcdef' };
    expect(() => requireTerms(person, '/agreements', CURRENT)).not.toThrow();
  });
});
