import { dec } from './decimal.js';
import type { TIngredientInfo, TOffer, TRecipeLine, TRecipeModel } from './model.js';
import type { TMeasureUnit } from './units.js';

let seq = 0;
const id = (prefix: string) => `${prefix}-${++seq}`;

export const offer = (
  amount: string,
  packQuantity: string,
  packUnit: TMeasureUnit,
  extra: Partial<TOffer> = {},
): TOffer => ({
  offerId: id('offer'),
  supplierId: 'sup',
  supplierName: 'DEMO Dobavljač',
  priceId: id('price'),
  isPreferred: false,
  packQuantity: dec(packQuantity),
  packUnit,
  amount: dec(amount),
  edibleYield: null,
  ...extra,
});

export const ingredient = (
  name: string,
  canonicalUnit: TIngredientInfo['canonicalUnit'],
  extra: Partial<TIngredientInfo> = {},
): TIngredientInfo => ({
  id: id('ing'),
  sku: name.toUpperCase(),
  name,
  canonicalUnit,
  densityGPerMl: null,
  pieceWeightG: null,
  defaultEdibleYield: dec(1),
  offers: [],
  nutrition: null,
  allergens: [],
  allergensReviewed: true,
  ...extra,
});

export const line = (
  ing: TIngredientInfo,
  quantity: string,
  unit: TMeasureUnit,
  edibleYield?: string,
): TRecipeLine => ({
  kind: 'ingredient',
  lineId: id('line'),
  ingredient: ing,
  quantity: dec(quantity),
  unit,
  edibleYield: edibleYield ? dec(edibleYield) : null,
  isOptional: false,
});

export const subLine = (recipe: TRecipeModel, grams: string): TRecipeLine => ({
  kind: 'subRecipe',
  lineId: id('line'),
  recipe,
  quantity: dec(grams),
  unit: 'G',
  isOptional: false,
});

export const recipe = (
  name: string,
  lines: TRecipeLine[],
  extra: Partial<TRecipeModel> = {},
): TRecipeModel => ({
  versionId: id('ver'),
  name,
  plannedServingCount: 4,
  yieldFactor: dec(1),
  lines,
  portions: [],
  ...extra,
});
