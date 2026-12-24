import type { TDec } from './decimal.js';
import type { TCanonicalUnit, TMeasureUnit, TUnitProfile } from './units.js';
import { type TPortionTier } from './calorie-levels.js';

/** Inputs to the calculators, resolved from the database for one `asOf` instant. */

export type TOffer = {
  offerId: string;
  supplierId: string;
  supplierName: string;
  priceId: string;
  isPreferred: boolean;
  packQuantity: TDec;
  packUnit: TMeasureUnit;
  /** Price per pack, excluding VAT. */
  amount: TDec;
  /** This supplier's edible share (0 < y ≤ 1); null = the ingredient default (ADR 023). */
  edibleYield: TDec | null;
};

export type TNutritionData = {
  basis: 'PER_100G' | 'PER_100ML' | 'PER_PIECE';
  isEstimate: boolean;
  source: string;
  values: Record<string, TDec>;
};

export type TAllergenLink = {
  code: string;
  relation: 'CONTAINS' | 'MAY_CONTAIN' | 'CROSS_CONTACT_RISK';
};

export type TIngredientInfo = TUnitProfile & {
  id: string;
  sku: string;
  name: string;
  defaultEdibleYield: TDec;
  offers: TOffer[];
  nutrition: TNutritionData | null;
  allergens: TAllergenLink[];
  /** Staff saved the allergen list (an empty list only counts once confirmed). */
  allergensReviewed: boolean;
};

export type TIngredientLine = {
  kind: 'ingredient';
  lineId: string;
  ingredient: TIngredientInfo;
  quantity: TDec;
  unit: TMeasureUnit;
  edibleYield: TDec | null;
  isOptional: boolean;
};

export type TSubRecipeLine = {
  kind: 'subRecipe';
  lineId: string;
  recipe: TRecipeModel;
  quantity: TDec;
  unit: TMeasureUnit;
  isOptional: boolean;
};

export type TRecipeLine = TIngredientLine | TSubRecipeLine;

export type TPackagingInfo = {
  skuId: string;
  code: string;
  name: string;
  quantity: TDec;
  priceId: string | null;
  unitAmount: TDec | null;
};

export type TPortionModel = {
  portionId: string;
  tier: TPortionTier;
  multiplier: TDec;
  finishedWeightGrams: TDec | null;
  packaging: TPackagingInfo[];
};

export type TRecipeModel = {
  versionId: string;
  name: string;
  plannedServingCount: number;
  yieldFactor: TDec;
  lines: TRecipeLine[];
  portions: TPortionModel[];
};

export type TIssue =
  | { code: 'NO_PRICE'; lineId: string; ingredient: string }
  | { code: 'UNIT_CONVERSION'; lineId: string; ingredient: string; missing: string }
  | { code: 'NO_NUTRITION'; lineId: string; ingredient: string }
  | { code: 'NUTRITION_BASIS'; lineId: string; ingredient: string; missing: string }
  | { code: 'NO_PACKAGING_PRICE'; portionTier: string; packaging: string }
  | { code: 'NO_PACKAGING'; portionTier: string }
  | { code: 'SUB_RECIPE_WEIGHT_UNKNOWN'; lineId: string; recipe: string };

export type TCanonical = TCanonicalUnit;
