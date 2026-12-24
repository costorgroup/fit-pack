import { describe, expect, it } from 'vitest';
import { groupSlots, poolOptions } from './slot-pool.js';

const dish = (optionId: string, slugs = [optionId], programIds: string[] = []) => ({
  optionId,
  items: slugs.map((recipeSlug) => ({ recipeSlug })),
  programIds,
});
const slot = (code: string, mealCategory: string, options: ReturnType<typeof dish>[]) => ({
  code,
  label: code,
  mealCategory,
  category: mealCategory,
  choose: 1,
  options,
});
const ids = (s: { options: { optionId: string }[] }) => s.options.map((o) => o.optionId);

describe('snacks share their dishes (ADR 041)', () => {
  const day = [
    slot('SNACK_1', 'SNACK', [dish('a'), dish('b')]),
    slot('LUNCH', 'LUNCH', [dish('salad'), dish('combo', ['salad', 'fruit'])]),
    slot('SNACK_2', 'SNACK', [dish('c'), dish('b2', ['b'])]),
  ];

  it('offers both lists in each snack slot, its own dishes first', () => {
    expect(poolOptions(day).map(ids)).toEqual([
      ['a', 'b', 'c', 'b2'],
      ['salad', 'combo'],
      ['c', 'b2', 'a', 'b'],
    ]);
  });

  it('shows one entry for both snacks, each dish once, and keeps combined meals apart', () => {
    const groups = groupSlots(poolOptions(day));
    expect(groups.map((g) => [g.label, g.choose, ids(g)])).toEqual([
      ['Užine', 2, ['a', 'b', 'c']],
      ['LUNCH', 1, ['salad', 'combo']],
    ]);
  });

  it('counts the snacks of the package', () => {
    const [snacks] = groupSlots(poolOptions(day), new Set(['LUNCH', 'SNACK_1']));
    expect(snacks).toMatchObject({ label: 'Užina', choose: 1 });
  });
});
