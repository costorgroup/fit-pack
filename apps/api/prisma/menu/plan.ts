import { INGREDIENTS, type TMenuIngredient } from './ingredients.js';
import { programsOf } from './programs.js';
import { RECIPES, type TMeal, type TMenuRecipe } from './recipes.js';
import { buildRotation, type TRotationMeal } from './rotation.js';

export const ROTATION_DAYS = 14;
const COLD_SENSITIVE = new Set(['SMOKED_TROUT', 'AVOCADO', 'SQUID', 'SHRIMP', 'TUNA']);

/**
 * PROPOSED holding hours, not a validation: cold meals with fish, seafood or avocado are left to
 * daily delivery, the rest may travel two days. The HACCP review must confirm every value.
 */
export const holdingHours = (recipe: TMenuRecipe): number =>
  !recipe.warm && recipe.lines.some(([key]) => COLD_SENSITIVE.has(key)) ? 36 : 60;

const toMeal = (recipe: TMenuRecipe): TRotationMeal => {
  const kinds = recipe.lines.map(([key]) => (INGREDIENTS[key] as TMenuIngredient).kind);
  return {
    slug: recipe.slug,
    programs: programsOf(recipe),
    hasFish: kinds.includes('fish'),
    hasMeat: kinds.includes('meat'),
    twoDays: holdingHours(recipe) >= 54,
  };
};
const pool = (meal: TMeal) => RECIPES.filter((r) => r.meal === meal).map(toMeal);

export const ROTATION = buildRotation(
  {
    BREAKFAST: pool('BREAKFAST'),
    LUNCH: pool('LUNCH'),
    DINNER: pool('DINNER'),
    SNACK: pool('SNACK'),
  },
  ROTATION_DAYS,
);
