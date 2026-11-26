import { describe, it, expect } from 'vitest';
import { requireTerms } from '../../src/guards/terms-first.js';

describe('wrong case, must-never 7', () => {
  it('a person without the terms opening their agreements', () => {
    const person = { first_name: 'Vostra', terms_accepted_at: null };
    expect(() => requireTerms(person, '/agreements')).not.toThrow();
  });
});
