import { describe, it, expect } from 'vitest';
import { unitsLeft, amountToUnits } from '../../src/money/units.js';

describe('units', () => {
  it('subtracts units sold, used and given; other entries do not touch units', () => {
    const entries = [
      { kind: 'sale', units: 5 },
      { kind: 'unit used', units: 2 },
      { kind: 'unit given', units: 3 },
      { kind: 'fee', amount: 6900 },
      { kind: 'revenue-share payment', amount: 12000 },
    ];
    expect(unitsLeft(66, entries)).toBe(56);
  });

  it('refuses to move more units than the agreement holds', () => {
    expect(() => unitsLeft(6, [{ kind: 'sale', units: 7 }])).toThrow(RangeError);
  });

  it('turns an amount into whole units, rounding down; the rest stays in revenue share', () => {
    expect(amountToUnits(51000, 4700)).toEqual({ units: 10, toRevenueShare: 4000 });
    expect(amountToUnits(4699, 4700)).toEqual({ units: 0, toRevenueShare: 4699 });
    expect(amountToUnits(9400, 4700)).toEqual({ units: 2, toRevenueShare: 0 });
  });
});
