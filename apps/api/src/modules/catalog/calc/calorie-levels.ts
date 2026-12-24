/**
 * Portion sizes (ADR 038). A calorie level N means "this meal's share of a full day of N kcal",
 * so one level sizes every meal of a package and production, packing and prices stay per portion
 * size. STANDARD is a recipe's base serving; together with LARGE it also belongs to plans sold
 * before calorie levels. Mirrored for the clients in `@fitpack/contracts`.
 */
export const CALORIE_TIERS = [
  'KCAL_1300',
  'KCAL_1600',
  'KCAL_2000',
  'KCAL_2600',
  'KCAL_3000',
] as const;
export type TCalorieTier = (typeof CALORIE_TIERS)[number];

export const PORTION_TIERS = ['STANDARD', 'LARGE', ...CALORIE_TIERS] as const;
export type TPortionTier = (typeof PORTION_TIERS)[number];

export const isCalorieTier = (tier: unknown): tier is TCalorieTier =>
  (CALORIE_TIERS as readonly unknown[]).includes(tier);

export const tierKcal = (tier: TCalorieTier): number => Number(tier.slice('KCAL_'.length));

/** Names of the levels (ADR 042); mirrors `@fitpack/contracts`. */
export const CALORIE_TIER_NAMES: Record<TCalorieTier, string> = {
  KCAL_1300: 'FitLight',
  KCAL_1600: 'FitSlim',
  KCAL_2000: 'FitBalance',
  KCAL_2600: 'FitPower',
  KCAL_3000: 'FitMax',
};

/** Levels offered to men and women; anyone may still choose any of them. */
export const LEVELS_BY_SEX: Record<'MALE' | 'FEMALE' | 'UNSPECIFIED', readonly TCalorieTier[]> = {
  MALE: ['KCAL_1600', 'KCAL_2000', 'KCAL_2600', 'KCAL_3000'],
  FEMALE: ['KCAL_1300', 'KCAL_1600', 'KCAL_2000', 'KCAL_2600'],
  UNSPECIFIED: CALORIE_TIERS,
};

/** Percent of the day's energy in one meal; a full day (3 meals + 2 snacks) adds up to 100. */
export const MEAL_ENERGY_SHARE: Record<string, number> = {
  BREAKFAST: 25,
  SNACK: 10,
  LUNCH: 30,
  DINNER: 25,
};

/** Multiple of the standard serving that brings a recipe to its share of the level's energy. */
export const calorieMultiplier = (
  tier: TCalorieTier,
  mealCategory: string,
  standardKcal: number,
): number | null => {
  const share = MEAL_ENERGY_SHARE[mealCategory];
  if (!share || !(standardKcal > 0)) return null;
  return (tierKcal(tier) * share) / 100 / standardKcal;
};
