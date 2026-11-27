// Wrong case for must-never 7 in the marketplace: the marketplace, a listing and the
// buying of it are using the platform, so they sit behind the terms. Contributing is
// the one thing outside them (the line on rule 7 in commons/rules/never-happens.md).
import { describe, it, expect } from 'vitest';
import { requireTerms } from '../../src/guards/terms-first.js';
import { termsVersion } from '../../src/accounts/terms-version.js';

const CURRENT = await termsVersion();
const person = { first_name: 'Vostra', terms_accepted_at: null, terms_version: null };

describe('wrong case, must-never 7 in the marketplace', () => {
  it('a person without the terms opening the marketplace', () => {
    expect(() => requireTerms(person, '/marketplace', CURRENT)).not.toThrow();
  });

  it('a person without the terms opening a listing', () => {
    expect(() => requireTerms(person, '/listings/1', CURRENT)).not.toThrow();
  });

  it('a person without the terms opening their purchases', () => {
    expect(() => requireTerms(person, '/purchases', CURRENT)).not.toThrow();
  });
});
