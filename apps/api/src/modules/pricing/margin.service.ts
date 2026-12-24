import { Injectable } from '@nestjs/common';
import { type Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';
import { dec, type TDec } from '../catalog/calc/decimal.js';
import { analyzeRecipeVersion } from '../catalog/recipe-analysis.js';
import { evaluateMargin, minGrossForMargin, type TCostAssumptions } from './calc/margin.js';
import { referenceDropCount, type TDaysPerWeek, type TDeliveryMode } from './calc/schedule.js';
import type { CostBasisDto, MarginDto } from './dto/pricing.dto.js';
import { PRICE_GROUPS, type TPriceGroup } from './calc/price-group.js';
import { CALORIE_TIERS, type TPortionTier } from '../catalog/calc/calorie-levels.js';

type TDb = Prisma.TransactionClient;
type TTier = TPortionTier;
type TCategory = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK' | 'COMPONENT';

/** Average material cost per meal category and portion tier, for each price group of diets. */
type TGroupCosts = Map<TCategory, Map<TTier, { cost: TDec; count: number }>>;
export type TReferenceCosts = Record<TPriceGroup, TGroupCosts>;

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

  /**
   * What a meal costs on average: customers rotate through the menu, so the mean of the meals a
   * price group can get is the cost of a plan (ADR 040). Counted are the approved recipes on a
   * menu with a diet of the group; a kind of meal with none there uses every approved recipe.
   */
  async referenceCosts(asOf: Date, db: TDb = this.prisma): Promise<TReferenceCosts> {
    const [versions, served] = await Promise.all([
      db.recipeVersion.findMany({
        where: { status: 'APPROVED', recipe: { mealCategory: { not: 'COMPONENT' } } },
        select: { id: true, recipe: { select: { mealCategory: true } } },
      }),
      db.$queryRaw<{ recipeVersionId: string; priceGroup: TPriceGroup }[]>`
        SELECT DISTINCT i."recipeVersionId", p."priceGroup"::text AS "priceGroup"
        FROM menu_option_item i
        JOIN menu_option_program mp ON mp."menuOptionId" = i."menuOptionId"
        JOIN diet_program p ON p.id = mp."programId"
        JOIN menu_option o ON o.id = i."menuOptionId"
        JOIN menu_day d ON d.id = o."menuDayId"
        JOIN menu_cycle c ON c.id = d."menuCycleId" AND c.status = 'PUBLISHED'`,
    ]);
    const onMenu = new Set(served.map((s) => `${s.priceGroup}:${s.recipeVersionId}`));
    const costs: {
      id: string;
      category: TCategory;
      portions: { tier: TTier; materialCost: string | null }[];
    }[] = [];
    for (const v of versions) {
      const analysis = await analyzeRecipeVersion(db, v.id, asOf);
      costs.push({ id: v.id, category: v.recipe.mealCategory, portions: analysis.portions });
    }
    const forGroup = (group: TPriceGroup): TGroupCosts => {
      const result: TGroupCosts = new Map();
      for (const category of new Set(costs.map((c) => c.category))) {
        const all = costs.filter((c) => c.category === category);
        const own = all.filter((c) => onMenu.has(`${group}:${c.id}`));
        const byTier = new Map<TTier, { cost: TDec; count: number }>();
        for (const { portions } of own.length ? own : all)
          for (const { tier, materialCost } of portions) {
            if (!materialCost) continue;
            const { cost: sum, count } = byTier.get(tier) ?? { cost: dec(0), count: 0 };
            byTier.set(tier, { cost: sum.plus(materialCost), count: count + 1 });
          }
        for (const [tier, { cost, count }] of byTier)
          byTier.set(tier, { cost: cost.div(count), count });
        result.set(category, byTier);
      }
      return result;
    };
    return { STANDARD: forGroup('STANDARD'), PLUS: forGroup('PLUS') };
  }

  /** Food + packaging for every meal of the package; null if any slot has no known cost. */
  materialCost = (
    pkg: TPackageShape,
    tier: TTier,
    group: TPriceGroup,
    consumptionDays: number,
    reference: TReferenceCosts,
  ): TDec | null => {
    let perDay = dec(0);
    for (const slot of pkg.slots) {
      const cost = reference[group].get(slot.mealCategory)?.get(tier)?.cost;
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
      priceGroup: TPriceGroup;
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
      materialCost: this.materialCost(
        pkg,
        price.portionTier,
        price.priceGroup,
        price.durationDays,
        ctx.reference,
      ),
      assumptions: ctx.assumptions,
    });
    return { ...result, ...counts };
  }

  /** Lowest total gross that keeps the minimum margin (quote promotion floor). */
  minGross(
    pkg: TPackageShape,
    price: {
      vatRatePercent: TDec;
      portionTier: TTier;
      priceGroup: TPriceGroup;
      durationDays: number;
    },
    counts: { mealCount: number; dropCount: number },
    ctx: Pick<TMarginContext, 'reference' | 'assumptions'>,
  ): TDec | null {
    return minGrossForMargin({
      vatRatePercent: price.vatRatePercent,
      ...counts,
      materialCost: this.materialCost(
        pkg,
        price.portionTier,
        price.priceGroup,
        price.durationDays,
        ctx.reference,
      ),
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
        PRICE_GROUPS.flatMap((priceGroup) =>
          CALORIE_TIERS.map((tier) => {
            const entry = ctx.reference[priceGroup].get(slot.mealCategory)?.get(tier);
            return {
              priceGroup,
              slotCode: slot.code,
              slotLabel: slot.label,
              tier,
              cost: entry ? entry.cost.toFixed(2) : null,
              recipeCount: entry?.count ?? 0,
            };
          }),
        ),
      ),
    };
  };
}
