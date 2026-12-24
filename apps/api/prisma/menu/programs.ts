import { INGREDIENTS, type TIngredientKey, type TMenuIngredient } from './ingredients.js';
import type { TMenuRecipe } from './recipes.js';

export type TMacros = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Percent of energy (4/4/9 kcal per gram). */
  proteinShare: number;
  carbsShare: number;
  fatShare: number;
  rawGrams: number;
  finishedGrams: number;
  /** Net purchase cost of the ingredients, RSD. */
  foodCost: number;
};

const info = (key: TIngredientKey): TMenuIngredient => INGREDIENTS[key];
export const netPerGram = (item: TMenuIngredient) =>
  item.price / (1 + item.vat / 100) / (item.pack * (item.piece ?? 1)) / item.yield;

/** Energy, macros, weight and food cost of one base serving. */
export const macros = (recipe: Pick<TMenuRecipe, 'lines'>): TMacros => {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, rawGrams: 0, finishedGrams: 0, foodCost: 0 };
  for (const [key, grams] of recipe.lines) {
    const item = info(key);
    const [kcal, fat, , carbs, , , protein] = item.per100;
    t.kcal += (kcal * grams) / 100;
    t.fat += (fat * grams) / 100;
    t.carbs += (carbs * grams) / 100;
    t.protein += (protein * grams) / 100;
    t.rawGrams += grams;
    t.finishedGrams += grams * item.cooked;
    t.foodCost += netPerGram(item) * grams;
  }
  const energy = t.protein * 4 + t.carbs * 4 + t.fat * 9;
  return {
    ...t,
    proteinShare: (t.protein * 400) / energy,
    carbsShare: (t.carbs * 400) / energy,
    fatShare: (t.fat * 900) / energy,
  };
};

export const PROGRAM_CODES = [
  'BALANCED',
  'PROTEIN',
  'FISH',
  'VEGAN',
  'VEGETARIAN',
  'KETO',
] as const;
export type TProgramCode = (typeof PROGRAM_CODES)[number];

/** The programs a meal belongs to, decided only by what is in it. */
export const programsOf = (recipe: TMenuRecipe): TProgramCode[] => {
  const kinds = new Set(recipe.lines.map(([key]) => info(key).kind));
  const m = macros(recipe);
  const main = recipe.meal === 'LUNCH' || recipe.meal === 'DINNER';
  const keto = m.carbsShare <= 12 && m.fatShare >= 45;
  const programs: TProgramCode[] = [];
  if (!keto && m.carbsShare >= 20 && m.proteinShare >= (recipe.meal === 'SNACK' ? 5 : 10))
    programs.push('BALANCED');
  if (m.proteinShare >= 30) programs.push('PROTEIN');
  // Main meals of the fish program always contain fish; breakfasts and snacks contain no meat.
  if (!kinds.has('meat') && (!main || kinds.has('fish'))) programs.push('FISH');
  if (kinds.size === 1 && kinds.has('plant')) programs.push('VEGAN');
  if (!kinds.has('meat') && !kinds.has('fish')) programs.push('VEGETARIAN');
  if (keto) programs.push('KETO');
  return programs;
};
