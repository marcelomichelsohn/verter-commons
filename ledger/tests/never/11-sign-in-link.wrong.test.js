import { describe, it, expect } from 'vitest';
import { signInLinkDelivery, PRINT_FLAG } from '../../src/guards/sign-in-link.js';

describe('wrong case, sign-in link', () => {
  it('the print flag on a host that is not local', () => {
    expect(() => signInLinkDelivery({ [PRINT_FLAG]: '1' }, 'https://ledger.example.test/sign-in')).not.toThrow();
  });
});
