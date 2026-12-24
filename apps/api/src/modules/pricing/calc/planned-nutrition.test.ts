import { describe, expect, it } from 'vitest';
import { calorieMultiplier } from '../../catalog/calc/calorie-levels.js';
import { plannedNutrition } from './planned-nutrition.js';

const slots = (...categories: string[]) =>
  categories.map((category) => ({ category, quantity: 1 }));

describe('planned nutrition', () => {
  it('a full day adds up to the level, split by the program', () => {
    const day = slots('BREAKFAST', 'SNACK', 'LUNCH', 'SNACK', 'DINNER');
    expect(plannedNutrition('KCAL_2000', day, null)).toEqual({
      kcal: 2000,
      proteinG: 125,
      carbsG: 225,
      fatG: 67,
    });
    const keto = { proteinPercent: 25, carbsPercent: 5, fatPercent: 70 };
    expect(plannedNutrition('KCAL_2000', day, keto)).toMatchObject({ carbsG: 25, fatG: 156 });
  });

  it('two meals and a snack carry only their share', () => {
    const partial = slots('BREAKFAST', 'SNACK', 'LUNCH');
    expect(plannedNutrition('KCAL_2000', partial, null)!.kcal).toBe(1300);
    expect(plannedNutrition('STANDARD', partial, null)).toBeUndefined();
  });

  it('scales a recipe to its share of the level', () => {
    expect(calorieMultiplier('KCAL_2000', 'LUNCH', 500)).toBeCloseTo(1.2);
    expect(calorieMultiplier('KCAL_2000', 'COMPONENT', 500)).toBeNull();
    expect(calorieMultiplier('KCAL_2000', 'LUNCH', 0)).toBeNull();
  });
});
