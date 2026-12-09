import { Injectable } from '@nestjs/common';
import { type Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';
import { dec, type TDec } from '../catalog/calc/decimal.js';
import { analyzeRecipeVersion } from '../catalog/recipe-analysis.js';
import { evaluateMargin, minGrossForMargin, type TCostAssumptions } from './calc/margin.js';
import { referenceDropCount, type TDaysPerWeek, type TDeliveryMode } from './calc/schedule.js';
import type { CostBasisDto, MarginDto } from './dto/pricing.dto.js';

type TDb = Prisma.TransactionClient;
type TTier = 'STANDARD' | 'LARGE';
type TCategory = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK' | 'COMPONENT';

/** Worst-case (highest) material cost per meal category and portion tier. */
export type TReferenceCosts = Map<TCategory, Map<TTier, { max: TDec; count: number }>>;

export type TPackageShape = {
  id: string;
  slots: { mealSlotId: string; quantity: number; mealCategory: TCategory }[];
};

export type TMarginContext = {
  asOf: Date;
  reference: TReferenceCosts;
  assumptions: TCostAssumptions | null;
  assumptionsEffectiveFrom: Date | null;
  kitchenName: string | null;
  /** MULTIPLE_DAILY drops per day for each package (max over the city's service areas). */
  periodsPerPackage: Map<string, number>;
};

export const toAssumptions = (row: {
  laborPerMeal: { toString(): string };
  energyPerMeal: { toString(): string };
  packingPerMeal: { toString(): string };
  deliveryCostPerDrop: { toString(): string };
  paymentFeePercent: { toString(): string };
  wasteAllowancePercent: { toString(): string };
  overheadPerMeal: { toString(): string };
  minContributionMarginPercent: { toString(): string };
}): TCostAssumptions => ({
  laborPerMeal: dec(row.laborPerMeal),
  energyPerMeal: dec(row.energyPerMeal),
  packingPerMeal: dec(row.packingPerMeal),
  deliveryCostPerDrop: dec(row.deliveryCostPerDrop),
  paymentFeePercent: dec(row.paymentFeePercent),
  wasteAllowancePercent: dec(row.wasteAllowancePercent),
  overheadPerMeal: dec(row.overheadPerMeal),
  minContributionMarginPercent: dec(row.minContributionMarginPercent),
});

/**
 * Margin evaluation of package prices (spec §8.2–8.3, ADR 008). Recipe costs come from the
 * live analysis at `asOf` (today's supplier prices), so supplier price changes show up in
 * margin previews immediately while historical snapshots stay untouched.
 */
@Injectable()
export class MarginService {
  constructor(private readonly prisma: PrismaService) {}

  async referenceCosts(asOf: Date, db: TDb = this.prisma): Promise<TReferenceCosts> {
    const versions = await db.recipeVersion.findMany({
      where: { status: 'APPROVED', recipe: { mealCategory: { not: 'COMPONENT' } } },
      select: { id: true, recipe: { select: { mealCategory: true } } },
    });
    const result: TReferenceCosts = new Map();
    for (const v of versions) {
      const analysis = await analyzeRecipeVersion(db, v.id, asOf);
      for (const portion of analysis.portions) {
        if (!portion.materialCost) continue;
        const byTier = result.get(v.recipe.mealCategory) ?? new Map();
        const current = byTier.get(portion.tier);
        const cost = dec(portion.materialCost);
        byTier.set(portion.tier, {
          max: current && current.max.gt(cost) ? current.max : cost,
          count: (current?.count ?? 0) + 1,
        });
        result.set(v.recipe.mealCategory, byTier);
      }
    }
    return result;
  }

  /** Food + packaging for every meal of the package; null if any slot has no known cost. */
  materialCost = (
    pkg: TPackageShape,
    tier: TTier,
    consumptionDays: number,
    reference: TReferenceCosts,
  ): TDec | null => {
    let perDay = dec(0);
    for (const slot of pkg.slots) {
      const cost = reference.get(slot.mealCategory)?.get(tier)?.max;
      if (!cost) return null;
      perDay = perDay.plus(cost.times(slot.quantity));
    }
    return perDay.times(consumptionDays);
  };

  async assumptionsFor(kitchenId: string, asOf: Date, db: TDb = this.prisma) {
    return db.costAssumptionSet.findFirst({
      where: { kitchenId, effectiveFrom: { lte: asOf } },
      orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
    });
  }

  /** The kitchen whose costs represent a city's price book (first active, then any). */
  primaryKitchen = async (cityId: string, db: TDb = this.prisma) =>
    db.kitchen.findFirst({
      where: { cityId },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });

  async context(cityId: string, asOf: Date, db: TDb = this.prisma): Promise<TMarginContext> {
    const kitchen = await this.primaryKitchen(cityId, db);
    const assumptions = kitchen ? await this.assumptionsFor(kitchen.id, asOf, db) : null;
    const [reference, periods, packages] = await Promise.all([
      this.referenceCosts(asOf, db),
      db.deliveryPeriod.findMany({
        where: { mode: 'MULTIPLE_DAILY', serviceArea: { cityId } },
        include: { slots: true },
      }),
      db.packageTemplate.findMany({ include: { slots: true } }),
    ]);
    const periodsPerPackage = new Map<string, number>();
    for (const pkg of packages) {
      const slotIds = new Set(pkg.slots.map((s) => s.mealSlotId));
      const byArea = new Map<string, number>();
      for (const p of periods) {
        if (p.slots.some((s) => slotIds.has(s.mealSlotId))) {
          byArea.set(p.serviceAreaId, (byArea.get(p.serviceAreaId) ?? 0) + 1);
        }
      }
      periodsPerPackage.set(pkg.id, Math.max(1, ...byArea.values()));
    }
    return {
      asOf,
      reference,
      assumptions: assumptions ? toAssumptions(assumptions) : null,
      assumptionsEffectiveFrom: assumptions?.effectiveFrom ?? null,
      kitchenName: kitchen?.name ?? null,
      periodsPerPackage,
    };
  }

  counts = (
    pkg: TPackageShape,
    price: { durationDays: number; daysPerWeek: number; deliveryMode: string },
    ctx: TMarginContext,
  ) => ({
    mealCount: price.durationDays * pkg.slots.reduce((n, s) => n + s.quantity, 0),
    dropCount: referenceDropCount(
      price.durationDays,
      price.daysPerWeek as TDaysPerWeek,
      price.deliveryMode as TDeliveryMode,
      ctx.periodsPerPackage.get(pkg.id) ?? 1,
    ),
  });

  evaluate(
    pkg: TPackageShape,
    price: {
      grossAmount: string;
      vatRatePercent: string;
      portionTier: TTier;
      durationDays: number;
      daysPerWeek: number;
      deliveryMode: string;
    },
    ctx: TMarginContext,
  ): MarginDto {
    const counts = this.counts(pkg, price, ctx);
    const result = evaluateMargin({
      gross: dec(price.grossAmount),
      vatRatePercent: dec(price.vatRatePercent),
      ...counts,
      materialCost: this.materialCost(pkg, price.portionTier, price.durationDays, ctx.reference),
      assumptions: ctx.assumptions,
    });
    return { ...result, ...counts };
  }

  /** Lowest total gross that keeps the minimum margin (quote promotion floor). */
  minGross(
    pkg: TPackageShape,
    price: { vatRatePercent: TDec; portionTier: TTier; durationDays: number },
    counts: { mealCount: number; dropCount: number },
    ctx: Pick<TMarginContext, 'reference' | 'assumptions'>,
  ): TDec | null {
    return minGrossForMargin({
      vatRatePercent: price.vatRatePercent,
      ...counts,
      materialCost: this.materialCost(pkg, price.portionTier, price.durationDays, ctx.reference),
      assumptions: ctx.assumptions,
    });
  }

  costBasis = async (ctx: TMarginContext): Promise<CostBasisDto> => {
    const slots = await this.prisma.mealSlot.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    return {
      kitchenName: ctx.kitchenName,
      assumptionsEffectiveFrom: ctx.assumptionsEffectiveFrom?.toISOString() ?? null,
      asOf: ctx.asOf.toISOString(),
      referenceCosts: slots.flatMap((slot) =>
        (['STANDARD', 'LARGE'] as const).map((tier) => {
          const entry = ctx.reference.get(slot.mealCategory)?.get(tier);
          return {
            slotCode: slot.code,
            slotLabel: slot.label,
            tier,
            cost: entry ? entry.max.toFixed(2) : null,
            recipeCount: entry?.count ?? 0,
          };
        }),
      ),
    };
  };
}
