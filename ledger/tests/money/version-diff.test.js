import { describe, it, expect } from 'vitest';
import { versionDiff } from '../../src/money/version-diff.js';
import { VERSION_ONE } from '../helpers/fixtures.js';

describe('what changed between two versions', () => {
  it('lists each changed field with its old and new value', () => {
    const next = { ...VERSION_ONE, share_percent: 25, goal: 'Ninety bookings a week for a month.' };
    expect(versionDiff(VERSION_ONE, next)).toEqual({
      share_percent: { from: 20, to: 25 },
      goal: { from: null, to: 'Ninety bookings a week for a month.' },
    });
  });

  it('compares installments as values, whether stored as text or not', () => {
    const asArray = { ...VERSION_ONE, money_installments: JSON.parse(VERSION_ONE.money_installments) };
    expect(versionDiff(VERSION_ONE, asArray)).toEqual({});
    const moved = JSON.parse(VERSION_ONE.money_installments);
    moved[2].due = '2027-03-05';
    expect(Object.keys(versionDiff(VERSION_ONE, { ...VERSION_ONE, money_installments: moved }))).toEqual(['money_installments']);
  });

  it('is empty when nothing changed', () => {
    expect(versionDiff(VERSION_ONE, { ...VERSION_ONE })).toEqual({});
  });
});
