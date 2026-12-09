import { dec, HUNDRED, type TDec, ZERO } from './decimal.js';
import type { TIssue, TRecipeModel } from './model.js';
import { batchCost } from './cost.js';
import { convertQuantity, UnitConversionError } from './units.js';

export type TNutritionTotals = {
  /** Nutrient code → amount for the whole batch (full precision). */
  totals: Record<string, TDec>;
  finishedWeightGrams: TDec | null;
  /** False when any line lacks nutrition data or a needed conversion. */
  isComplete: boolean;
  /** True when any contributing value is a generic estimate (not a lab result). */
  isEstimate: boolean;
  issues: TIssue[];
};

const BASIS_UNIT = { PER_100G: 'G', PER_100ML: 'ML', PER_PIECE: 'PIECE' } as const;

const addInto = (target: Record<string, TDec>, values: Record<string, TDec>, factor: TDec) => {
  for (const [code, amount] of Object.entries(values)) {
    target[code] = (target[code] ?? ZERO).plus(amount.times(factor));
  }
};

/**
 * Batch nutrient totals from edible quantities (ADR 007). Cooking changes the weight, not the
 * totals; sub-recipes contribute pro rata by finished grams.
 */
export const batchNutrition = (model: TRecipeModel): TNutritionTotals => {
  const totals: Record<string, TDec> = {};
  const issues: TIssue[] = [];
  let isComplete = true;
  let isEstimate = false;

  for (const line of model.lines) {
    if (line.kind === 'subRecipe') {
      const sub = batchNutrition(line.recipe);
      issues.push(...sub.issues);
      isComplete &&= sub.isComplete;
      isEstimate ||= sub.isEstimate;
      if (!sub.finishedWeightGrams || sub.finishedWeightGrams.lte(0)) {
        isComplete = false;
        issues.push({
          code: 'SUB_RECIPE_WEIGHT_UNKNOWN',
          lineId: line.lineId,
          recipe: line.recipe.name,
        });
        continue;
      }
      const grams = convertQuantity(line.quantity, line.unit, 'G', {
        densityGPerMl: null,
        pieceWeightG: null,
      });
      addInto(totals, sub.totals, grams.div(sub.finishedWeightGrams));
      continue;
    }
    const { ingredient } = line;
    if (!ingredient.nutrition) {
      isComplete = false;
      issues.push({ code: 'NO_NUTRITION', lineId: line.lineId, ingredient: ingredient.name });
      continue;
    }
    const { basis, values } = ingredient.nutrition;
    isEstimate ||= ingredient.nutrition.isEstimate;
    try {
      const amount = convertQuantity(line.quantity, line.unit, BASIS_UNIT[basis], ingredient);
      addInto(totals, values, basis === 'PER_PIECE' ? amount : amount.div(HUNDRED));
    } catch (error) {
      if (!(error instanceof UnitConversionError)) throw error;
      isComplete = false;
      issues.push({
        code: 'NUTRITION_BASIS',
        lineId: line.lineId,
        ingredient: ingredient.name,
        missing: error.missing,
      });
    }
  }

  return {
    totals,
    finishedWeightGrams: batchCost(model).finishedWeightGrams,
    isComplete,
    isEstimate,
    issues,
  };
};

/** Scales batch totals to one portion (`multiplier` standard servings). */
export const portionNutrition = (
  batch: TNutritionTotals,
  plannedServingCount: number,
  multiplier: TDec,
): Record<string, TDec> => {
  const share = multiplier.div(dec(plannedServingCount));
  return Object.fromEntries(Object.entries(batch.totals).map(([k, v]) => [k, v.times(share)]));
};

/** Display rounding per nutrient definition (energy 0 dp, others 1 dp). */
export const roundNutrient = (value: TDec, decimals: number): string =>
  value.toDecimalPlaces(decimals).toFixed(decimals);
