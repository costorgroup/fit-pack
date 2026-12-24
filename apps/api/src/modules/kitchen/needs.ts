import { type Prisma } from '../../generated/prisma/client.js';
import { batchCost, portionCost } from '../catalog/calc/cost.js';
import { dec, roundMoney, type TDec } from '../catalog/calc/decimal.js';
import type { TIssue } from '../catalog/calc/model.js';
import { loadRecipeModel } from '../catalog/loader.js';
import { ceil4, portionRequirements, type TRequirementIssue } from './calc/requirements.js';
import { type TPortionTier } from '../catalog/calc/calorie-levels.js';

type TDb = Prisma.TransactionClient;

export type TNeed = {
  ingredientId: string | null;
  packagingSkuId: string | null;
  name: string;
  canonicalUnit: string;
  quantity: TDec;
};

export const needKey = (n: Pick<TNeed, 'ingredientId' | 'packagingSkuId'>) =>
  n.ingredientId ? `i:${n.ingredientId}` : `p:${n.packagingSkuId}`;

/**
 * Ingredients (purchased quantity) and packaging for `portions` portions of one approved
 * recipe version and tier, plus the material-cost estimate at today's prices (ADR 011).
 */
export const portionNeeds = async (
  db: TDb,
  recipeVersionId: string,
  tier: TPortionTier,
  portions: number,
  asOf = new Date(),
): Promise<{ needs: TNeed[]; issues: TRequirementIssue[]; estimatedCost: TDec | null }> => {
  const model = await loadRecipeModel(db, recipeVersionId, asOf);
  const portion = model.portions.find((p) => p.tier === tier);
  const req = portionRequirements(model, portions, portion?.multiplier ?? dec(1));
  const needs: TNeed[] = [...req.items.values()].map((r) => ({
    ingredientId: r.ingredient.id,
    packagingSkuId: null,
    name: r.ingredient.name,
    canonicalUnit: r.ingredient.canonicalUnit,
    quantity: ceil4(r.quantity),
  }));
  for (const p of portion?.packaging ?? []) {
    needs.push({
      ingredientId: null,
      packagingSkuId: p.skuId,
      name: p.name,
      canonicalUnit: 'PIECE',
      quantity: ceil4(p.quantity.times(portions)),
    });
  }
  let estimatedCost: TDec | null = null;
  if (portion) {
    const issues: TIssue[] = [];
    const cost = portionCost(batchCost(model), model, portion, issues);
    estimatedCost = cost.materialCost ? roundMoney(cost.materialCost.times(portions)) : null;
  }
  return { needs, issues: req.issues, estimatedCost };
};
