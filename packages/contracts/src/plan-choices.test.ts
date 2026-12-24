import { describe, expect, it } from 'vitest';
import { calorieMultiplier, levelCards, plannedNutrition } from './calorie-levels';
import { partialPackageFor, planChoices, pricesForProgram } from './plan-choices';

const FULL = ['BREAKFAST', 'SNACK_1', 'LUNCH', 'SNACK_2', 'DINNER'].map((code) => ({ code }));
const plan = { packageTemplateId: 'p', portionTier: 'KCAL_2000', deliveryMode: 'DAILY' };
const price = (durationId: string, daysPerWeek: number, mealDays: number, amount: number) => ({
  ...plan,
  durationId,
  daysPerWeek,
  mealDays,
  grossAmount: `${amount}.00`,
});
const durations = [
  { id: 'w3', label: '21 dan', isTrial: false, weeks: 3 },
  { id: 't', label: 'Test dan', isTrial: true, weeks: null },
  { id: 'w1', label: '7 dana', isTrial: false, weeks: 1 },
];

describe('plan choices (ADR 038)', () => {
  it('gives five choices in three groups', () => {
    const groups = planChoices(
      durations,
      [
        price('t', 5, 1, 1100),
        price('t', 7, 1, 1100),
        price('w1', 5, 5, 5000),
        price('w1', 7, 7, 7000),
        price('w3', 5, 15, 14100),
        price('w3', 7, 21, 19750),
        { ...price('w3', 7, 21, 1), portionTier: 'KCAL_1300' },
      ],
      plan,
    );
    expect(groups.map((g) => [g.title, g.choices.map((c) => c.label)])).toEqual([
      ['Test obrok', ['1 dan']],
      ['Nedeljna pretplata', ['Bez vikenda', 'Sa vikendom']],
      ['Tronedeljna pretplata', ['Bez vikenda', 'Sa vikendom']],
    ]);
    expect(groups[2]!.choices.every((c) => c.bestPerDay)).toBe(true);
    expect(groups[1]!.choices.some((c) => c.bestPerDay)).toBe(false);
  });

  it('leaves out what has no price', () => {
    const groups = planChoices(durations, [price('w1', 5, 5, 5000)], plan);
    expect(groups.flatMap((g) => g.choices.map((c) => c.key))).toEqual(['w1:5']);
    expect(groups[0]!.choices[0]!.bestPerDay).toBe(false);
  });

  it('finds the partial package for two chosen meals', () => {
    const packages = [
      { id: 'full', kind: 'FULL_DAY', slots: FULL },
      { id: 'bl', kind: 'PARTIAL', slots: [FULL[0]!, FULL[1]!, FULL[2]!] },
      { id: 'ld', kind: 'PARTIAL', slots: [FULL[2]!, FULL[1]!, FULL[4]!] },
    ];
    expect(partialPackageFor(packages, ['DINNER', 'LUNCH'])?.id).toBe('ld');
    expect(partialPackageFor(packages, ['BREAKFAST', 'DINNER'])).toBeUndefined();
    expect(partialPackageFor(packages, ['LUNCH'])).toBeUndefined();
  });
});

describe('calorie levels (ADR 038)', () => {
  it('scales a recipe to its share of the day', () => {
    expect(calorieMultiplier('KCAL_2000', 'LUNCH', 400)).toBe(1.5);
    expect(calorieMultiplier('KCAL_2000', 'SNACK', 200)).toBe(1);
    expect(calorieMultiplier('KCAL_2000', 'COMPONENT', 200)).toBeNull();
    expect(calorieMultiplier('KCAL_2000', 'LUNCH', 0)).toBeNull();
  });

  it('splits the energy by the program and counts only the meals of the package', () => {
    expect(plannedNutrition('KCAL_2000', FULL, null)).toEqual({
      kcal: 2000,
      proteinG: 125,
      carbsG: 225,
      fatG: 67,
    });
    const keto = { proteinPercent: 25, carbsPercent: 5, fatPercent: 70 };
    const partial = plannedNutrition('KCAL_2000', [FULL[0]!, FULL[1]!, FULL[2]!], keto);
    expect(partial).toMatchObject({ kcal: 1300, carbsG: 16 });
  });

  it('offers the levels of each sex and says when an effect is only typical', () => {
    expect(levelCards('MALE', null).map((l) => l.label)).toEqual([
      'FitSlim · 1600 kcal',
      'FitBalance · 2000 kcal',
      'FitPower · 2600 kcal',
      'FitMax · 3000 kcal',
    ]);
    expect(levelCards('FEMALE', null).map((l) => l.label)).toEqual([
      'FitLight · 1300 kcal',
      'FitSlim · 1600 kcal',
      'FitBalance · 2000 kcal',
      'FitPower · 2600 kcal',
    ]);
    expect(levelCards('MALE', null)[0]!.effectLabel).toBe('Obično za mršavljenje');
    const fit = {
      recommendedTier: 'KCAL_2000' as const,
      levels: [
        {
          portionTier: 'KCAL_2000' as const,
          effect: 'LOSE' as const,
          differencePercent: -18,
          notAdvised: false,
        },
      ],
    };
    expect(levelCards('MALE', fit)[1]).toMatchObject({
      recommended: true,
      effectLabel: 'Za mršavljenje',
      difference: '18% manje nego što trošite',
    });
  });
});

describe('price groups (ADR 040)', () => {
  it('shows a diet only the prices of its group', () => {
    const options = {
      programs: [
        { id: 'fish', priceGroup: 'PLUS' },
        { id: 'mixed', priceGroup: 'STANDARD' },
      ],
      prices: [
        { priceGroup: 'STANDARD', grossAmount: '1' },
        { priceGroup: 'PLUS', grossAmount: '2' },
      ],
    };
    const amounts = (id: string | null) => pricesForProgram(options, id).map((p) => p.grossAmount);
    expect(amounts('fish')).toEqual(['2']);
    expect(amounts('mixed')).toEqual(['1']);
    expect(amounts(null)).toEqual(['1']);
    expect(pricesForProgram(undefined, 'fish')).toEqual([]);
  });
});
