import { type Prisma } from '../../generated/prisma/client.js';
import { dec } from './calc/decimal.js';
import type {
  TIngredientInfo,
  TNutritionData,
  TPackagingInfo,
  TRecipeLine,
  TRecipeModel,
} from './calc/model.js';

type TDb = Prisma.TransactionClient;

/** `[validFrom, validTo)` contains `asOf`. */
export const effectiveAt = (asOf: Date) => ({
  validFrom: { lte: asOf },
  OR: [{ validTo: null }, { validTo: { gt: asOf } }],
});

export const ingredientInclude = (asOf: Date) =>
  ({
    allergens: { include: { allergen: { select: { code: true } } } },
    category: { select: { id: true, name: true } },
    nutrition: { where: { isCurrent: true }, include: { values: true } },
    supplierItems: {
      where: { isActive: true, deletedAt: null, supplier: { status: 'ACTIVE', deletedAt: null } },
      include: {
        supplier: { select: { id: true, name: true } },
        prices: { where: effectiveAt(asOf), orderBy: { validFrom: 'desc' }, take: 1 },
      },
    },
  }) satisfies Prisma.IngredientInclude;

export type TIngredientRow = Prisma.IngredientGetPayload<{
  include: ReturnType<typeof ingredientInclude>;
}>;

/** Maps an ingredient row (with effective prices at `asOf`) to calculator input. */
export const toIngredientInfo = (row: TIngredientRow): TIngredientInfo => {
  const nutritionRow = row.nutrition[0];
  const nutrition: TNutritionData | null = nutritionRow
    ? {
        basis: nutritionRow.basis,
        isEstimate: nutritionRow.isEstimate,
        source: nutritionRow.source,
        values: Object.fromEntries(nutritionRow.values.map((v) => [v.nutrientCode, dec(v.amount)])),
      }
    : null;
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    canonicalUnit: row.canonicalUnit,
    densityGPerMl: row.densityGPerMl ? dec(row.densityGPerMl) : null,
    pieceWeightG: row.pieceWeightG ? dec(row.pieceWeightG) : null,
    defaultEdibleYield: dec(row.defaultEdibleYield),
    nutrition,
    allergens: row.allergens.map((a) => ({ code: a.allergen.code, relation: a.relation })),
    allergensReviewed: row.allergensReviewedAt !== null,
    offers: row.supplierItems.flatMap((item) => {
      const price = item.prices[0];
      return price
        ? [
            {
              offerId: item.id,
              supplierId: item.supplier.id,
              supplierName: item.supplier.name,
              priceId: price.id,
              isPreferred: item.isPreferred,
              packQuantity: dec(item.packQuantity),
              packUnit: item.packUnit,
              amount: dec(price.amount),
              edibleYield: item.edibleYield ? dec(item.edibleYield) : null,
            },
          ]
        : [];
    }),
  };
};

const MAX_DEPTH = 6;

/**
 * Loads a recipe version (and nested sub-recipe versions) with prices effective at `asOf`.
 * Depth is bounded as a second line of defence; cycles are rejected when drafts are saved.
 */
export const loadRecipeModel = async (
  db: TDb,
  versionId: string,
  asOf: Date,
  depth = 0,
): Promise<TRecipeModel> => {
  if (depth > MAX_DEPTH) throw new Error('Sub-recipe nesting is too deep.');
  const version = await db.recipeVersion.findUniqueOrThrow({
    where: { id: versionId },
    include: {
      recipe: { select: { name: true } },
      lines: {
        orderBy: { sortOrder: 'asc' },
        include: { ingredient: { include: ingredientInclude(asOf) } },
      },
      portions: {
        orderBy: { tier: 'asc' },
        include: {
          packaging: {
            include: {
              packagingSku: {
                include: {
                  prices: { where: effectiveAt(asOf), orderBy: { validFrom: 'desc' }, take: 1 },
                },
              },
            },
          },
        },
      },
    },
  });

  const lines: TRecipeLine[] = [];
  for (const line of version.lines) {
    if (line.ingredient) {
      lines.push({
        kind: 'ingredient',
        lineId: line.id,
        ingredient: toIngredientInfo(line.ingredient),
        quantity: dec(line.quantity),
        unit: line.unit,
        edibleYield: line.edibleYield ? dec(line.edibleYield) : null,
        isOptional: line.isOptional,
      });
    } else if (line.subRecipeVersionId) {
      lines.push({
        kind: 'subRecipe',
        lineId: line.id,
        recipe: await loadRecipeModel(db, line.subRecipeVersionId, asOf, depth + 1),
        quantity: dec(line.quantity),
        unit: line.unit,
        isOptional: line.isOptional,
      });
    }
  }

  return {
    versionId: version.id,
    name: version.recipe.name,
    plannedServingCount: version.plannedServingCount,
    yieldFactor: dec(version.yieldFactor),
    lines,
    portions: version.portions.map((p) => ({
      portionId: p.id,
      tier: p.tier,
      multiplier: dec(p.multiplier),
      finishedWeightGrams: p.finishedWeightGrams ? dec(p.finishedWeightGrams) : null,
      packaging: p.packaging.map(
        (req): TPackagingInfo => ({
          skuId: req.packagingSkuId,
          code: req.packagingSku.code,
          name: req.packagingSku.name,
          quantity: dec(req.quantity),
          priceId: req.packagingSku.prices[0]?.id ?? null,
          unitAmount: req.packagingSku.prices[0]
            ? dec(req.packagingSku.prices[0].unitAmount)
            : null,
        }),
      ),
    })),
  };
};

/** Every recipe id reachable through sub-recipe lines of `versionId` (cycle detection). */
export const reachableRecipeIds = async (db: TDb, versionId: string): Promise<Set<string>> => {
  const seen = new Set<string>();
  const recipes = new Set<string>();
  const queue = [versionId];
  while (queue.length) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const v = await db.recipeVersion.findUnique({
      where: { id },
      select: { recipeId: true, lines: { select: { subRecipeVersionId: true } } },
    });
    if (!v) continue;
    recipes.add(v.recipeId);
    for (const l of v.lines) if (l.subRecipeVersionId) queue.push(l.subRecipeVersionId);
  }
  return recipes;
};
