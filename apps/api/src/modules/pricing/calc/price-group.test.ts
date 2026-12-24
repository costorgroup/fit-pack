import { describe, expect, it } from 'vitest';
import { priceForGroup, pricesByGroup } from './price-group.js';

const cell = (priceGroup: 'STANDARD' | 'PLUS', amount: number, daysPerWeek = 5) => ({
  packageTemplateId: 'p',
  durationId: 'd',
  portionTier: 'KCAL_2000',
  deliveryMode: 'DAILY',
  daysPerWeek,
  priceGroup,
  amount,
});

describe('price groups (ADR 040)', () => {
  it('uses the own price of a group, else the standard one', () => {
    expect(priceForGroup([cell('STANDARD', 1), cell('PLUS', 2)], 'PLUS')?.amount).toBe(2);
    expect(priceForGroup([cell('STANDARD', 1)], 'PLUS')?.amount).toBe(1);
    expect(priceForGroup([cell('PLUS', 2)], 'STANDARD')).toBeUndefined();
  });
  it('lists every combination for both groups', () => {
    const rows = pricesByGroup([cell('STANDARD', 1), cell('PLUS', 2), cell('STANDARD', 3, 7)]);
    expect(rows.map((r) => [r.daysPerWeek, r.priceGroup, r.amount])).toEqual([
      [5, 'STANDARD', 1],
      [5, 'PLUS', 2],
      [7, 'STANDARD', 3],
      [7, 'PLUS', 3],
    ]);
  });
});
