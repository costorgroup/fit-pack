import { describe, expect, it } from 'vitest';
import { choiceHint, choiceState, mealChoices } from './meal-choice';

const dish = (optionId: string, recipeSlug = optionId) => ({ optionId, items: [{ recipeSlug }] });
const slot = (slotCode: string, mealCategory: string, selectedOptionId: string | null) => ({
  slotCode,
  slotLabel: slotCode,
  mealCategory,
  selectedOptionId,
  options: [dish('a'), dish('b'), dish('c'), dish('b2', 'b')],
});

describe('meal choices of a day', () => {
  it('makes one choice of both snacks and lists each dish once, the chosen entry first', () => {
    const [snacks, lunch] = mealChoices([
      slot('SNACK_1', 'SNACK', 'a'),
      slot('LUNCH', 'LUNCH', 'c'),
      slot('SNACK_2', 'SNACK', 'b2'),
    ]);
    expect(snacks).toMatchObject({ key: 'SNACK_1', label: 'Užine' });
    expect(snacks!.options.map((o) => o.optionId)).toEqual(['a', 'b2', 'c']);
    expect(choiceHint(snacks!.slots.length, snacks!.options.length)).toBe('biraš 2 od 3');
    expect(lunch).toMatchObject({ label: 'LUNCH' });
    expect(mealChoices([slot('SNACK_1', 'SNACK', null)])[0]!.label).toBe('SNACK_1');
  });

  it('sends the next dish to the slot that was unticked', () => {
    const [snacks] = mealChoices([slot('SNACK_1', 'SNACK', 'a'), slot('SNACK_2', 'SNACK', 'b')]);
    const full = choiceState(snacks!, new Set());
    expect(full.checked).toEqual(['a', 'b']);
    expect(full.open).toEqual([]);
    const free = choiceState(snacks!, new Set(['SNACK_1']));
    expect(free.checked).toEqual(['b']);
    expect(free.open.map((s) => s.slotCode)).toEqual(['SNACK_1']);
    expect(free.slotOf('a')?.slotCode).toBe('SNACK_1');
    expect(free.slotOf('c')).toBeUndefined();
  });

  it('asks for another dish when both slots hold the same one', () => {
    const [snacks] = mealChoices([slot('SNACK_1', 'SNACK', 'b'), slot('SNACK_2', 'SNACK', 'b2')]);
    const state = choiceState(snacks!, new Set());
    expect(state.checked).toHaveLength(1);
    expect(state.open.map((s) => s.slotCode)).toEqual(['SNACK_2']);
  });
});
