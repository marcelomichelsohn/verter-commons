import { describe, it, expect } from 'vitest';
import { rulesInForce } from '../../src/money/rules-in-force.js';
import { rules } from '../../src/commons.js';

describe('rules an agreement was signed before', () => {
  const list = [
    { file: 'a.md', text: 'older rule', date: '2026-11-13' },
    { file: 'a.md', text: 'same-day rule', date: '2026-11-20' },
    { file: 'b.md', text: 'newer rule', date: '2026-11-23' },
  ];

  it('lists only rules that came into force after the signing day', () => {
    expect(rulesInForce('2026-11-20', list).map((r) => r.text)).toEqual(['newer rule']);
    expect(rulesInForce('2026-11-01', list)).toHaveLength(3);
    expect(rulesInForce('2026-12-01', list)).toHaveLength(0);
  });

  it('works on the real rules files', () => {
    const all = rules();
    const signedOn = '2026-11-20';
    const after = rulesInForce(signedOn, all);
    expect(after.every((r) => r.date > signedOn)).toBe(true);
    expect(all.filter((r) => r.date <= signedOn).length + after.length).toBe(all.length);
  });

  it('refuses a date it can not read', () => {
    expect(() => rulesInForce('20/11/2026', list)).toThrow();
  });
});
