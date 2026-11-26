import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { signInLinkDelivery, PRINT_FLAG } from '../../src/guards/sign-in-link.js';

describe('sign-in link: printed to the log only on this machine', () => {
  it('prints to the log with the flag on localhost or 127.0.0.1', () => {
    expect(signInLinkDelivery({ [PRINT_FLAG]: '1' }, 'http://localhost:8787/sign-in')).toBe('log');
    expect(signInLinkDelivery({ [PRINT_FLAG]: '1' }, 'http://127.0.0.1:8787/sign-in')).toBe('log');
  });

  it('emails in every other case', () => {
    expect(signInLinkDelivery({}, 'http://localhost:8787/sign-in')).toBe('email');
    expect(signInLinkDelivery({}, 'https://ledger.example.test/sign-in')).toBe('email');
    expect(signInLinkDelivery({ [PRINT_FLAG]: '0' }, 'http://localhost:8787/sign-in')).toBe('email');
  });

  it('wrangler.toml does not carry the flag', () => {
    const toml = readFileSync(new URL('../../wrangler.toml', import.meta.url), 'utf8');
    expect(toml).not.toContain(PRINT_FLAG);
  });
});
