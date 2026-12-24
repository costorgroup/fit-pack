/**
 * Calorie levels (ADR 038) for the clients; mirrors the API's `catalog/calc/calorie-levels.ts`.
 * A level N sizes every meal as its share of a full day of N kcal.
 */
export const CALORIE_TIERS = [
  'KCAL_1300',
  'KCAL_1600',
  'KCAL_2000',
  'KCAL_2600',
  'KCAL_3000',
] as const;
export type TCalorieTier = (typeof CALORIE_TIERS)[number];

/** Names of the levels (ADR 042); shown together with the calories, never instead of them. */
export const CALORIE_TIER_NAMES: Record<TCalorieTier, string> = {
  KCAL_1300: 'FitLight',
  KCAL_1600: 'FitSlim',
  KCAL_2000: 'FitBalance',
  KCAL_2600: 'FitPower',
  KCAL_3000: 'FitMax',
};

export const PORTION_TIER_LABELS = {
  STANDARD: 'Standardna porcija',
  LARGE: 'Velika porcija',
  KCAL_1300: 'FitLight · 1300 kcal',
  KCAL_1600: 'FitSlim · 1600 kcal',
  KCAL_2000: 'FitBalance · 2000 kcal',
  KCAL_2600: 'FitPower · 2600 kcal',
  KCAL_3000: 'FitMax · 3000 kcal',
} as const;
export type TPortionTier = keyof typeof PORTION_TIER_LABELS;
export const PORTION_TIERS = Object.keys(PORTION_TIER_LABELS) as TPortionTier[];

export const tierKcal = (tier: TCalorieTier): number => Number(tier.slice('KCAL_'.length));

export type TLevelSex = 'MALE' | 'FEMALE';
export const LEVELS_BY_SEX: Record<TLevelSex, readonly TCalorieTier[]> = {
  MALE: ['KCAL_1600', 'KCAL_2000', 'KCAL_2600', 'KCAL_3000'],
  FEMALE: ['KCAL_1300', 'KCAL_1600', 'KCAL_2000', 'KCAL_2600'],
};

export type TLevelEffect = 'LOSE' | 'MAINTAIN' | 'GAIN';
export const LEVEL_EFFECT_LABELS: Record<TLevelEffect, string> = {
  LOSE: 'Za mršavljenje',
  MAINTAIN: 'Za održavanje težine',
  GAIN: 'Za gojenje',
};

/** What a level usually does for an average adult; used only until we know the customer's body. */
const TYPICAL_EFFECT: Record<TLevelSex, Partial<Record<TCalorieTier, TLevelEffect>>> = {
  MALE: { KCAL_1600: 'LOSE', KCAL_2000: 'LOSE', KCAL_2600: 'MAINTAIN', KCAL_3000: 'GAIN' },
  FEMALE: { KCAL_1300: 'LOSE', KCAL_1600: 'LOSE', KCAL_2000: 'MAINTAIN', KCAL_2600: 'GAIN' },
};

/** Percent of the day's energy per meal slot (and per recipe category: SNACK). */
export const MEAL_ENERGY_SHARE: Record<string, number> = {
  SNACK: 10,
  BREAKFAST: 25,
  SNACK_1: 10,
  LUNCH: 30,
  SNACK_2: 10,
  DINNER: 25,
};

/** Multiple of the standard serving that brings a recipe to its share of the level's energy. */
export const calorieMultiplier = (
  tier: TCalorieTier,
  mealCategory: string,
  standardKcal: number,
): number | null => {
  const share = MEAL_ENERGY_SHARE[mealCategory];
  return share && standardKcal > 0 ? (tierKcal(tier) * share) / 100 / standardKcal : null;
};

type TMacros = { proteinPercent: number; carbsPercent: number; fatPercent: number };
const BALANCED: TMacros = { proteinPercent: 25, carbsPercent: 45, fatPercent: 30 };

/** Planned daily kcal and grams of a package at a level, split by the diet program. */
export const plannedNutrition = (
  tier: TCalorieTier,
  slots: readonly { code: string; quantity?: number }[],
  program: TMacros | null | undefined,
) => {
  const share = slots.reduce((n, s) => n + (MEAL_ENERGY_SHARE[s.code] ?? 0) * (s.quantity ?? 1), 0);
  const kcal = Math.round((tierKcal(tier) * share) / 1000) * 10;
  const m = program ?? BALANCED;
  return {
    kcal,
    proteinG: Math.round((kcal * m.proteinPercent) / 400),
    carbsG: Math.round((kcal * m.carbsPercent) / 400),
    fatG: Math.round((kcal * m.fatPercent) / 900),
  };
};

/** "Proteini 125 g · Ugljeni hidrati 225 g · Masti 67 g" */
export const macrosText = (n: { proteinG: number; carbsG: number; fatG: number }) =>
  `Proteini ${n.proteinG}\u00a0g · Ugljeni hidrati ${n.carbsG}\u00a0g · Masti ${n.fatG}\u00a0g`;

type TLevelFitLike = {
  portionTier: TCalorieTier;
  effect: TLevelEffect;
  differencePercent: number;
  notAdvised: boolean;
};

/** One card per level offered to this sex, with its effect (personal, or typical without data). */
export const levelCards = (
  sex: TLevelSex,
  fit: { levels: readonly TLevelFitLike[]; recommendedTier: TCalorieTier | null } | null,
) =>
  LEVELS_BY_SEX[sex].map((tier) => {
    const own = fit?.levels.find((l) => l.portionTier === tier);
    const effect = own?.effect ?? TYPICAL_EFFECT[sex][tier]!;
    return {
      tier,
      label: PORTION_TIER_LABELS[tier],
      effect,
      effectLabel: own
        ? LEVEL_EFFECT_LABELS[effect]
        : `Obično ${lower(LEVEL_EFFECT_LABELS[effect])}`,
      personal: !!own,
      recommended: !!fit && fit.recommendedTier === tier,
      notAdvised: own?.notAdvised ?? false,
      /** "15% manje nego što trošite" */
      difference: own ? differenceText(own.differencePercent) : null,
    };
  });

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const differenceText = (percent: number) =>
  Math.abs(percent) < 3
    ? 'približno koliko trošite'
    : `${Math.abs(percent)}% ${percent < 0 ? 'manje' : 'više'} nego što trošite`;
