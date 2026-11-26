// From which month the revenue share counts (commons/rules/hard-lines.md, in force since
// 2026-11-26): the first full month after signing; an agreement signed before that rule
// counts from the month it was signed.
import { describe, it, expect } from 'vitest';
import { firstShareMonth } from '../../src/routes/results.js';

describe('the first month the share counts', () => {
  it('is the month after signing, from the day the rule came into force', () => {
    expect(firstShareMonth('2026-11-26')).toBe('2026-12');
    expect(firstShareMonth('2026-11-30')).toBe('2026-12');
    expect(firstShareMonth('2026-12-03')).toBe('2027-01');
    expect(firstShareMonth('2027-01-01')).toBe('2027-02');
  });

  it('is the month of signing for an agreement signed before the rule', () => {
    expect(firstShareMonth('2026-11-13')).toBe('2026-11');
    expect(firstShareMonth('2026-10-01')).toBe('2026-10');
  });

  it('is nothing for an agreement not signed yet', () => {
    expect(firstShareMonth(null)).toBe('');
  });
});
