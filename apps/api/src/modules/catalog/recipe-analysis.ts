import { type Prisma } from '../../generated/prisma/client.js';
import { recipeAllergens, type TAllergenSummary } from './calc/allergens.js';
import { batchCost, portionCost, type TCostLine } from './calc/cost.js';
import { dec, HUNDRED, roundMoney, type TDec } from './calc/decimal.js';
import type { TIssue } from './calc/model.js';
import { batchNutrition, portionNutrition, roundNutrient } from './calc/nutrition.js';
import { loadRecipeModel } from './loader.js';
import { type TPortionTier } from './calc/calorie-levels.js';

type TDb = Prisma.TransactionClient;

export type TNutrientValue = { code: string; label: string; unit: string; amount: string };

export type TPortionAnalysis = {
  portionId: string;
  tier: TPortionTier;
  multiplier: string;
  finishedWeightGrams: string | null;
  foodCost: string | null;
  packagingCost: string | null;
  materialCost: string | null;
  packaging: {
    code: string;
    name: string;
    quantity: string;
    unitAmount: string | null;
    cost: string | null;
  }[];
  nutrition: TNutrientValue[];
};

export type TRecipeAnalysis = {
  versionId: string;
  asOf: string;
  /** Cost of every line and every portion's packaging is known. */
  costComplete: boolean;
  nutritionComplete: boolean;
  nutritionIsEstimate: boolean;
  issues: TIssue[];
  batchFoodCost: string | null;
  finishedWeightGrams: string | null;
  plannedServingCount: number;
  lines: TCostLine[];
  portions: TPortionAnalysis[];
  per100g: TNutrientValue[];
  allergens: TAllergenSummary;
};

const fixed4 = (v: TDec | null) => (v ? v.toDecimalPlaces(4).toFixed(4) : null);
const money = (v: TDec | null) => (v ? roundMoney(v).toFixed(2) : null);

const issueKey = (i: TIssue) => JSON.stringify(i);

/** Live analysis of one version with prices effective at `asOf` (nothing is stored). */
export const analyzeRecipeVersion = async (
  db: TDb,
  versionId: string,
  asOf: Date,
): Promise<TRecipeAnalysis> => {
  // Sequential on purpose: `db` may be an interactive transaction (one connection).
  const model = await loadRecipeModel(db, versionId, asOf);
  const nutrients = await db.nutrientDefinition.findMany({ orderBy: { sortOrder: 'asc' } });
  const batch = batchCost(model);
  const nutrition = batchNutrition(model);
  const issues: TIssue[] = [...batch.issues, ...nutrition.issues];

  const present = (values: Record<string, TDec>): TNutrientValue[] =>
    nutrients
      .filter((n) => values[n.code] !== undefined)
      .map((n) => ({
        code: n.code,
        label: n.label,
        unit: n.unit,
        amount: roundNutrient(values[n.code]!, n.decimals),
      }));

  let packagingComplete = true;
  const portions = model.portions.map((portion): TPortionAnalysis => {
    const cost = portionCost(batch, model, portion, issues);
    if (!cost.packagingCost || portion.packaging.length === 0) packagingComplete = false;
    return {
      portionId: portion.portionId,
      tier: portion.tier,
      multiplier: portion.multiplier.toString(),
      finishedWeightGrams: portion.finishedWeightGrams?.toFixed(2) ?? null,
      foodCost: money(cost.foodCost),
      packagingCost: money(cost.packagingCost),
      materialCost: cost.materialCost?.toFixed(2) ?? null,
      packaging: cost.packaging.map((p) => ({
        code: p.code,
        name: p.name,
        quantity: p.quantity,
        unitAmount: p.unitAmount ? dec(p.unitAmount).toFixed(4) : null,
        cost: p.cost ? dec(p.cost).toFixed(4) : null,
      })),
      nutrition: present(
        portionNutrition(nutrition, model.plannedServingCount, portion.multiplier),
      ),
    };
  });

  const per100g =
    nutrition.finishedWeightGrams && nutrition.finishedWeightGrams.gt(0)
      ? present(
          Object.fromEntries(
            Object.entries(nutrition.totals).map(([k, v]) => [
              k,
              v.times(HUNDRED).div(nutrition.finishedWeightGrams!),
            ]),
          ),
        )
      : [];

  const unique = [...new Map(issues.map((i) => [issueKey(i), i])).values()];
  return {
    versionId,
    asOf: asOf.toISOString(),
    costComplete: batch.foodCost !== null && packagingComplete && portions.length > 0,
    nutritionComplete: nutrition.isComplete,
    nutritionIsEstimate: nutrition.isEstimate,
    issues: unique,
    batchFoodCost: fixed4(batch.foodCost),
    finishedWeightGrams: batch.finishedWeightGrams?.toFixed(2) ?? null,
    plannedServingCount: model.plannedServingCount,
    lines: batch.lines.map((l) => ({
      ...l,
      purchasedQuantity: l.purchasedQuantity ? dec(l.purchasedQuantity).toFixed(4) : null,
      unitCost: l.unitCost ? dec(l.unitCost).toFixed(6) : null,
      cost: l.cost ? dec(l.cost).toFixed(4) : null,
    })),
    portions,
    per100g,
    allergens: recipeAllergens(model),
  };
};

export type TApprovalChecks = {
  allergensReviewed: boolean;
  nutritionReviewed: boolean;
  packagingReviewed: boolean;
  foodSafetyReviewed: boolean;
};

export type TApprovalProblem =
  | 'NOT_IN_REVIEW'
  | 'CHECKLIST_INCOMPLETE'
  | 'NO_INGREDIENTS'
  | 'NO_PORTIONS'
  | 'NO_STANDARD_PORTION'
  | 'COST_INCOMPLETE'
  | 'ALLERGENS_UNREVIEWED';

/** Reasons approval is not possible yet (empty = approvable). */
export const approvalProblems = (
  status: string,
  lineCount: number,
  analysis: TRecipeAnalysis,
  checks: TApprovalChecks,
): TApprovalProblem[] => {
  const problems: TApprovalProblem[] = [];
  if (status !== 'IN_REVIEW') problems.push('NOT_IN_REVIEW');
  if (!Object.values(checks).every(Boolean)) problems.push('CHECKLIST_INCOMPLETE');
  if (lineCount === 0) problems.push('NO_INGREDIENTS');
  if (analysis.portions.length === 0) problems.push('NO_PORTIONS');
  if (!analysis.portions.some((p) => p.tier === 'STANDARD')) problems.push('NO_STANDARD_PORTION');
  if (!analysis.costComplete) problems.push('COST_INCOMPLETE');
  // Safety: an ingredient nobody checked can not count as allergen-free (ADR 017).
  if (analysis.allergens.unreviewed.length > 0) problems.push('ALLERGENS_UNREVIEWED');
  return problems;
};

/**
 * Approves an IN_REVIEW version inside the caller's transaction: retires the previously
 * approved version of the same recipe and writes immutable cost/nutrition/allergen snapshots
 * (ADR 007). Callers check `approvalProblems` first.
 */
export const approveVersion = async (
  db: TDb,
  input: { versionId: string; actorId: string | null; note: string | null; asOf: Date },
): Promise<TRecipeAnalysis> => {
  const version = await db.recipeVersion.findUniqueOrThrow({
    where: { id: input.versionId },
    select: { id: true, recipeId: true },
  });
  const analysis = await analyzeRecipeVersion(db, input.versionId, input.asOf);
  const now = new Date();
  await db.recipeVersion.updateMany({
    where: { recipeId: version.recipeId, status: 'APPROVED' },
    data: { status: 'RETIRED', retiredAt: now },
  });
  await db.recipeVersion.update({
    where: { id: version.id },
    data: {
      status: 'APPROVED',
      approvedAt: now,
      approvedById: input.actorId,
      approvalNote: input.note,
    },
  });
  for (const portion of analysis.portions) {
    await db.recipeCostSnapshot.create({
      data: {
        recipeVersionId: version.id,
        portionId: portion.portionId,
        reason: 'APPROVAL',
        asOf: input.asOf,
        foodCost: portion.foodCost!,
        packagingCost: portion.packagingCost!,
        materialCost: portion.materialCost!,
        breakdown: {
          batchFoodCost: analysis.batchFoodCost,
          plannedServingCount: analysis.plannedServingCount,
          multiplier: portion.multiplier,
          lines: analysis.lines,
          packaging: portion.packaging,
        } as Prisma.InputJsonValue,
        createdById: input.actorId,
      },
    });
    await db.recipeNutritionSnapshot.create({
      data: {
        recipeVersionId: version.id,
        portionId: portion.portionId,
        values: Object.fromEntries(portion.nutrition.map((n) => [n.code, n.amount])),
        finishedWeightGrams: portion.finishedWeightGrams,
        isComplete: analysis.nutritionComplete,
        isEstimate: analysis.nutritionIsEstimate,
        warnings: analysis.issues.filter(
          (i) => i.code.startsWith('NO_NUTRITION') || i.code === 'NUTRITION_BASIS',
        ) as Prisma.InputJsonValue,
      },
    });
  }
  await db.recipeAllergenSnapshot.create({
    data: {
      recipeVersionId: version.id,
      contains: analysis.allergens.contains,
      mayContain: analysis.allergens.mayContain,
      crossContact: analysis.allergens.crossContact,
    },
  });
  return analysis;
};
