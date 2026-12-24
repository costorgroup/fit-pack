import {
  isCalorieTier,
  MEAL_ENERGY_SHARE,
  tierKcal,
  type TPortionTier,
} from '../../catalog/calc/calorie-levels.js';

type TMacros = { proteinPercent: number; carbsPercent: number; fatPercent: number };
const DEFAULT_MACROS: TMacros = { proteinPercent: 25, carbsPercent: 45, fatPercent: 30 };

/**
 * Planned daily energy and macronutrients of a package at a calorie level (ADR 038): the level's
 * share for each meal in it, split by the program's plan. Protein and carbohydrate have 4 kcal
 * per gram, fat 9. A plan, not a measurement: every meal shows its own values.
 */
export const plannedNutrition = (
  tier: TPortionTier,
  slots: readonly { category: string; quantity: number }[],
  program: TMacros | null,
) => {
  if (!isCalorieTier(tier)) return undefined;
  const share = slots.reduce((n, s) => n + (MEAL_ENERGY_SHARE[s.category] ?? 0) * s.quantity, 0);
  const kcal = Math.round((tierKcal(tier) * share) / 1000) * 10;
  const { proteinPercent, carbsPercent, fatPercent } = program ?? DEFAULT_MACROS;
  return {
    kcal,
    proteinG: Math.round((kcal * proteinPercent) / 400),
    carbsG: Math.round((kcal * carbsPercent) / 400),
    fatG: Math.round((kcal * fatPercent) / 900),
  };
};
