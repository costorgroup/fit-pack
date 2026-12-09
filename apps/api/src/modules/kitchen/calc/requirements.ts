import { batchCost, lineYield } from '../../catalog/calc/cost.js';
import { dec, ONE, type TDec, ZERO } from '../../catalog/calc/decimal.js';
import type { TIngredientInfo, TRecipeModel } from '../../catalog/calc/model.js';
import { toCanonical, UnitConversionError } from '../../catalog/calc/units.js';

/**
 * Purchased-quantity requirements of a recipe version for a number of portions (spec §12.2,
 * ADR 011). Recipe lines state the edible quantity, so the purchase quantity is
 * edible ÷ yield — applied exactly once. Sub-recipes scale by the grams used ÷ the
 * sub-recipe's finished batch weight. Optional lines are included (they are prepared).
 */
export type TRequirement = {
  ingredient: Pick<TIngredientInfo, 'id' | 'sku' | 'name' | 'canonicalUnit'>;
  /** Purchased quantity in the ingredient's canonical unit (g / ml / piece). */
  quantity: TDec;
};

export type TRequirementIssue =
  | { code: 'UNIT_CONVERSION'; ingredient: string }
  | { code: 'SUB_RECIPE_WEIGHT_UNKNOWN'; recipe: string };

/** Human-readable (Serbian) description of a requirement issue. */
export const issueLabel = (issue: TRequirementIssue): string =>
  issue.code === 'UNIT_CONVERSION'
    ? `${issue.ingredient}: jedinica ne može da se preračuna`
    : `${issue.recipe}: nepoznata gotova težina pod-recepta`;

export type TRequirements = { items: Map<string, TRequirement>; issues: TRequirementIssue[] };

const add = (target: Map<string, TRequirement>, ing: TIngredientInfo, qty: TDec) => {
  const current = target.get(ing.id);
  target.set(ing.id, {
    ingredient: { id: ing.id, sku: ing.sku, name: ing.name, canonicalUnit: ing.canonicalUnit },
    quantity: (current?.quantity ?? ZERO).plus(qty),
  });
};

/** Requirements of `batches` whole batches (fractional allowed). */
export const batchRequirements = (
  model: TRecipeModel,
  batches: TDec,
  out: TRequirements = { items: new Map(), issues: [] },
): TRequirements => {
  for (const line of model.lines) {
    if (line.kind === 'subRecipe') {
      const finished = batchCost(line.recipe).finishedWeightGrams;
      if (!finished || finished.lte(0)) {
        out.issues.push({ code: 'SUB_RECIPE_WEIGHT_UNKNOWN', recipe: line.recipe.name });
        continue;
      }
      // Sub-recipe lines are always grams of the finished sub-recipe (DB CHECK).
      const grams = line.unit === 'KG' ? line.quantity.times(1000) : line.quantity;
      batchRequirements(line.recipe, batches.times(grams).div(finished), out);
      continue;
    }
    const yieldFactor = lineYield(line);
    try {
      const edible = toCanonical(line.quantity, line.unit, line.ingredient);
      add(out.items, line.ingredient, edible.div(yieldFactor).times(batches));
    } catch (error) {
      if (!(error instanceof UnitConversionError)) throw error;
      out.issues.push({ code: 'UNIT_CONVERSION', ingredient: line.ingredient.name });
    }
  }
  return out;
};

/** Requirements for `portions` portions of one tier (multiplier × standard serving). */
export const portionRequirements = (
  model: TRecipeModel,
  portions: number,
  multiplier: TDec = ONE,
): TRequirements =>
  batchRequirements(model, dec(portions).times(multiplier).div(model.plannedServingCount));

/** Round up to 4 decimals (stock quantities are numeric(14,4); never under-order). */
export const ceil4 = (value: TDec): TDec => value.toDecimalPlaces(4, 2 /* ROUND_CEIL */);
