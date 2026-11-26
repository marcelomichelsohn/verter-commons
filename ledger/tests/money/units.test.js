import { describe, it, expect } from 'vitest';
import { unitCount, unitsLeft, amountToUnits } from '../../src/money/units.js';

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

  it('units in open listings count against what is left', () => {
    const entries = [{ kind: 'sale', units: 5 }, { kind: 'unit used', units: 2 }];
    expect(unitCount(66, entries, 10)).toEqual({ agreed: 66, sold: 5, used: 2, given: 0, listed: 10, left: 49, over: 0 });
    expect(unitsLeft(66, entries, 10)).toBe(49);
  });

  it('when a later version holds fewer units than already moved, none are left and it says by how many', () => {
    expect(unitCount(6, [{ kind: 'sale', units: 7 }])).toMatchObject({ left: 0, over: 1 });
    expect(unitCount(10, [{ kind: 'unit given', units: 8 }], 5)).toMatchObject({ left: 0, over: 3 });
  });

  it('refuses a count that is not a whole number', () => {
    expect(() => unitCount(6, [{ kind: 'sale', units: 1.5 }])).toThrow(TypeError);
    expect(() => unitCount(6, [], -1)).toThrow(TypeError);
  });

  it('turns an amount into whole units, rounding down; the rest stays in revenue share', () => {
    expect(amountToUnits(51000, 4700)).toEqual({ units: 10, toRevenueShare: 4000 });
    expect(amountToUnits(4699, 4700)).toEqual({ units: 0, toRevenueShare: 4699 });
    expect(amountToUnits(9400, 4700)).toEqual({ units: 2, toRevenueShare: 0 });
  });
});
