import { dec, roundMoney, sum, type TDec, ZERO } from './decimal.js';
import type {
  TIngredientInfo,
  TIssue,
  TOffer,
  TPortionModel,
  TRecipeLine,
  TRecipeModel,
} from './model.js';
import { convertQuantity, toCanonical, UnitConversionError } from './units.js';

export type TChosenOffer = {
  offer: TOffer;
  /** Per purchased canonical unit. */
  unitCost: TDec;
  /** Edible share used with this offer (offer yield, else the ingredient default). */
  edibleYield: TDec;
  /** Per edible canonical unit: unitCost ÷ edibleYield (what the kitchen really pays). */
  edibleUnitCost: TDec;
};

/** Cost of one canonical unit (g / ml / piece) of an offer's pack, excluding VAT. */
export const offerUnitCost = (offer: TOffer, ingredient: TIngredientInfo): TDec =>
  offer.amount.div(toCanonical(offer.packQuantity, offer.packUnit, ingredient));

/** The offer's own edible yield, else the ingredient default (ADR 023). */
export const offerYield = (offer: TOffer | null, ingredient: TIngredientInfo): TDec =>
  offer?.edibleYield ?? ingredient.defaultEdibleYield;

/**
 * ADR 007/023: the preferred offer if it has an effective price, otherwise the lowest cost per
 * **edible** unit (a cheaper chicken with more trim can cost more). Offers whose pack cannot
 * be normalized for this ingredient are skipped.
 */
export const chooseOffer = (ingredient: TIngredientInfo): TChosenOffer | null => {
  const priced = ingredient.offers.flatMap((offer): TChosenOffer[] => {
    try {
      const unitCost = offerUnitCost(offer, ingredient);
      const edibleYield = offerYield(offer, ingredient);
      return [{ offer, unitCost, edibleYield, edibleUnitCost: unitCost.div(edibleYield) }];
    } catch (error) {
      if (error instanceof UnitConversionError) return [];
      throw error;
    }
  });
  const preferred = priced.find((p) => p.offer.isPreferred);
  if (preferred) return preferred;
  return priced.reduce<TChosenOffer | null>(
    (best, p) => (!best || p.edibleUnitCost.lt(best.edibleUnitCost) ? p : best),
    null,
  );
};

/**
 * Edible yield of a recipe line: the line override, else the chosen offer's yield, else the
 * ingredient default. Cost and purchasing use the same rule, so they never disagree.
 */
export const lineYield = (
  line: { edibleYield: TDec | null; ingredient: TIngredientInfo },
  chosen: TChosenOffer | null = chooseOffer(line.ingredient),
): TDec => line.edibleYield ?? chosen?.edibleYield ?? line.ingredient.defaultEdibleYield;

export type TCostLine = {
  lineId: string;
  kind: 'ingredient' | 'subRecipe';
  name: string;
  quantity: string;
  unit: string;
  edibleYield: string | null;
  /** Purchased quantity in the canonical unit (edible ÷ yield). */
  purchasedQuantity: string | null;
  canonicalUnit: string | null;
  unitCost: string | null;
  supplierName: string | null;
  offerId: string | null;
  priceId: string | null;
  cost: string | null;
};

export type TBatchCost = {
  /** Null when any line could not be costed (see issues). */
  foodCost: TDec | null;
  /** Finished batch weight in grams (edible grams × yield factor), null if unknown. */
  finishedWeightGrams: TDec | null;
  lines: TCostLine[];
  issues: TIssue[];
};

const NO_FACTORS = { densityGPerMl: null, pieceWeightG: null };

/** Edible weight of a line in grams, or null when it cannot be expressed in grams. */
const edibleGrams = (line: TRecipeLine): TDec | null => {
  if (line.kind === 'subRecipe') return convertQuantity(line.quantity, line.unit, 'G', NO_FACTORS);
  try {
    return convertQuantity(line.quantity, line.unit, 'G', line.ingredient);
  } catch (error) {
    if (error instanceof UnitConversionError) return null;
    throw error;
  }
};

/** Food cost of one whole batch of a recipe version (all lines, nested sub-recipes). */
export const batchCost = (model: TRecipeModel): TBatchCost => {
  const issues: TIssue[] = [];
  const lines: TCostLine[] = [];
  const costs: TDec[] = [];
  let complete = true;
  let weightKnown = true;
  const weights: TDec[] = [];

  for (const line of model.lines) {
    const grams = edibleGrams(line);
    if (grams) weights.push(grams);
    else weightKnown = false;

    if (line.kind === 'subRecipe') {
      const sub = batchCost(line.recipe);
      issues.push(...sub.issues);
      const subGrams = convertQuantity(line.quantity, line.unit, 'G', NO_FACTORS);
      let cost: TDec | null = null;
      if (!sub.finishedWeightGrams || sub.finishedWeightGrams.lte(0)) {
        issues.push({
          code: 'SUB_RECIPE_WEIGHT_UNKNOWN',
          lineId: line.lineId,
          recipe: line.recipe.name,
        });
      } else if (sub.foodCost) {
        cost = subGrams.times(sub.foodCost.div(sub.finishedWeightGrams));
      }
      if (!cost) complete = false;
      else costs.push(cost);
      lines.push({
        lineId: line.lineId,
        kind: 'subRecipe',
        name: line.recipe.name,
        quantity: line.quantity.toString(),
        unit: line.unit,
        edibleYield: null,
        purchasedQuantity: subGrams.toString(),
        canonicalUnit: 'G',
        unitCost: cost ? cost.div(subGrams).toString() : null,
        supplierName: null,
        offerId: null,
        priceId: null,
        cost: cost?.toString() ?? null,
      });
      continue;
    }

    const { ingredient } = line;
    const chosen = chooseOffer(ingredient);
    const yieldFactor = lineYield(line, chosen);
    const base: TCostLine = {
      lineId: line.lineId,
      kind: 'ingredient',
      name: ingredient.name,
      quantity: line.quantity.toString(),
      unit: line.unit,
      edibleYield: yieldFactor.toString(),
      purchasedQuantity: null,
      canonicalUnit: ingredient.canonicalUnit,
      unitCost: null,
      supplierName: null,
      offerId: null,
      priceId: null,
      cost: null,
    };
    let purchased: TDec;
    try {
      purchased = toCanonical(line.quantity, line.unit, ingredient).div(yieldFactor);
    } catch (error) {
      if (!(error instanceof UnitConversionError)) throw error;
      issues.push({
        code: 'UNIT_CONVERSION',
        lineId: line.lineId,
        ingredient: ingredient.name,
        missing: error.missing,
      });
      complete = false;
      lines.push(base);
      continue;
    }
    if (!chosen) {
      issues.push({ code: 'NO_PRICE', lineId: line.lineId, ingredient: ingredient.name });
      complete = false;
      lines.push({ ...base, purchasedQuantity: purchased.toString() });
      continue;
    }
    const cost = purchased.times(chosen.unitCost);
    costs.push(cost);
    lines.push({
      ...base,
      purchasedQuantity: purchased.toString(),
      unitCost: chosen.unitCost.toString(),
      supplierName: chosen.offer.supplierName,
      offerId: chosen.offer.offerId,
      priceId: chosen.offer.priceId,
      cost: cost.toString(),
    });
  }

  return {
    foodCost: complete ? sum(costs) : null,
    finishedWeightGrams: weightKnown ? sum(weights).times(model.yieldFactor) : null,
    lines,
    issues,
  };
};

export type TPortionCost = {
  portionId: string;
  tier: string;
  multiplier: string;
  foodCost: TDec | null;
  packagingCost: TDec | null;
  /** Rounded to para; null when food or packaging cost is incomplete. */
  materialCost: TDec | null;
  packaging: {
    code: string;
    name: string;
    quantity: string;
    unitAmount: string | null;
    priceId: string | null;
    cost: string | null;
  }[];
};

/** Per-portion material cost: share of the batch food cost + the portion's own packaging. */
export const portionCost = (
  batch: TBatchCost,
  model: TRecipeModel,
  portion: TPortionModel,
  issues: TIssue[],
): TPortionCost => {
  const servingShare = portion.multiplier.div(dec(model.plannedServingCount));
  const foodCost = batch.foodCost ? batch.foodCost.times(servingShare) : null;
  if (portion.packaging.length === 0)
    issues.push({ code: 'NO_PACKAGING', portionTier: portion.tier });
  let packagingComplete = true;
  const packaging = portion.packaging.map((p) => {
    if (!p.unitAmount) {
      packagingComplete = false;
      issues.push({ code: 'NO_PACKAGING_PRICE', portionTier: portion.tier, packaging: p.name });
    }
    const cost = p.unitAmount ? p.unitAmount.times(p.quantity) : null;
    return {
      code: p.code,
      name: p.name,
      quantity: p.quantity.toString(),
      unitAmount: p.unitAmount?.toString() ?? null,
      priceId: p.priceId,
      cost: cost?.toString() ?? null,
    };
  });
  const packagingCost = packagingComplete
    ? sum(packaging.map((p) => (p.cost ? dec(p.cost) : ZERO)))
    : null;
  return {
    portionId: portion.portionId,
    tier: portion.tier,
    multiplier: portion.multiplier.toString(),
    foodCost,
    packagingCost,
    materialCost: foodCost && packagingCost ? roundMoney(foodCost.plus(packagingCost)) : null,
    packaging,
  };
};
