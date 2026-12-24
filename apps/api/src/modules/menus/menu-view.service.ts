import { Injectable } from '@nestjs/common';
import { dec, type TDec, ZERO } from '../catalog/calc/decimal.js';
import { type TLocalDate } from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { type Prisma } from '../../generated/prisma/client.js';
import {
  assessOption,
  assessProfile,
  inProgram,
  type TCustomerSafetyProfile,
  type TOptionEligibility,
  type TProfileSafety,
} from './calc/eligibility.js';
import {
  combineSafety,
  menuDaysByDate,
  optionDisplayName,
  optionNameEn,
  type TMenuOptionRow,
} from './rotation-data.js';
import { loadCustomerSafetyProfile, loadKitchenControls, loadRecipeSafety } from './safety-data.js';
import { type TPortionTier } from '../catalog/calc/calorie-levels.js';
import { poolOptions } from './calc/slot-pool.js';
import { mealPhotoPath } from '../catalog/photo.js';

type TDb = Prisma.TransactionClient;

export type TMenuNutrient = { code: string; label: string; unit: string; amount: string };

export type TMenuOptionItemView = {
  recipeVersionId: string;
  recipeSlug: string;
  name: string;
  illustration: string | null;
  svgMarkup: string | null;
  photoPath: string | null;
  finishedWeightGrams: string | null;
};

export type TMenuOptionView = {
  optionId: string;
  /** The slot the menu lists it under; other slots of the same kind offer it too. */
  slotId: string;
  /** Every recipe served in this option (one meal-selection row each). */
  recipeVersionIds: string[];
  items: TMenuOptionItemView[];
  recipeSlug: string;
  name: string;
  nameEn: string | null;
  description: string | null;
  illustration: string | null;
  svgMarkup: string | null;
  photoPath: string | null;
  photoCredit: string | null;
  portionTiers: TPortionTier[];
  priceSupplement: string;
  defaultPriority: number;
  allergens: { contains: string[]; mayContain: string[]; crossContact: string[] } | null;
  nutrition: TMenuNutrient[];
  nutritionIsEstimate: boolean;
  finishedWeightGrams: string | null;
  storageInstructions: string | null;
  reheatingInstructions: string | null;
  programIds: string[];
  /** Tagged with the customer's program: preferred as the default choice. */
  inProgram: boolean;
  holdingHours: number | null;
  eligibility: TOptionEligibility | null;
};

export type TMenuDayView = {
  date: TLocalDate;
  slots: {
    slotId: string;
    code: string;
    label: string;
    category: string;
    options: TMenuOptionView[];
  }[];
};

export type TMenuView = {
  kitchenId: string;
  days: TMenuDayView[];
  profileSafety: TProfileSafety | null;
  /** The customer's program allows only its own meals as defaults (ADR 038). */
  strictProgram: boolean;
};

export type TCustomerContext = {
  profile: TCustomerSafetyProfile;
  programId: string | null;
  modeMinHoldingHours: number | null;
  strictProgram: boolean;
  /** Portion size whose weight and nutrition are shown (the standard one otherwise). */
  portionTier: TPortionTier | null;
};

/**
 * Published menu of one kitchen for a date range, optionally evaluated for one customer
 * (menu-display safety stage, spec §9.1). Unsafe options are returned with their status so
 * clients can explain them; clients must not offer anything that is not ELIGIBLE.
 */
@Injectable()
export class MenuViewService {
  constructor(private readonly prisma: PrismaService) {}

  customerContext = async (
    userId: string,
    programId: string | null,
    modeMinHoldingHours: number | null,
    portionTier: TPortionTier | null = null,
  ): Promise<TCustomerContext> => ({
    profile: await loadCustomerSafetyProfile(this.prisma, userId),
    programId,
    modeMinHoldingHours,
    portionTier,
    strictProgram: programId
      ? ((await this.prisma.dietProgram.findUnique({ where: { id: programId } }))?.isStrict ??
        false)
      : false,
  });

  async publishedMenu(
    kitchenId: string,
    from: TLocalDate,
    to: TLocalDate,
    customer: TCustomerContext | null,
    db: TDb = this.prisma,
  ): Promise<TMenuView> {
    // Sequential: `db` may be an interactive transaction (one connection).
    const byDate = await menuDaysByDate(db, kitchenId, from, to);
    const slots = await db.mealSlot.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    const nutrients = await db.nutrientDefinition.findMany({ orderBy: { sortOrder: 'asc' } });
    const versionIds = [...byDate.values()].flatMap((d) =>
      d.options.flatMap((o) => o.items.map((i) => i.recipeVersionId)),
    );
    const safety = await loadRecipeSafety(db, versionIds, kitchenId);
    const profileSafety = customer
      ? assessProfile(customer.profile, await loadKitchenControls(db, kitchenId))
      : null;

    const portionOf = <T extends { tier: TPortionTier }>(portions: readonly T[]) =>
      portions.find((p) => p.tier === customer?.portionTier) ??
      portions.find((p) => p.tier === 'STANDARD');
    const view = (o: TMenuOptionRow): TMenuOptionView => {
      const info = combineSafety(o.items.map((i) => safety.get(i.recipeVersionId)));
      const totals = new Map<string, TDec>();
      let estimate = false;
      let weight: TDec | null = ZERO;
      for (const item of o.items) {
        const portion = portionOf(item.recipeVersion.portions);
        const snapshot = portion?.nutritionSnapshots[0];
        if (!snapshot || snapshot.isEstimate) estimate = true;
        for (const [code, amount] of Object.entries(
          (snapshot?.values ?? {}) as Record<string, string>,
        ))
          totals.set(code, (totals.get(code) ?? ZERO).plus(dec(amount)));
        weight =
          weight && portion?.finishedWeightGrams
            ? weight.plus(dec(portion.finishedWeightGrams))
            : null;
      }
      const first = o.items[0]!.recipeVersion;
      const programIds = o.programs.map((p) => p.programId);
      return {
        optionId: o.id,
        slotId: o.mealSlotId,
        recipeVersionIds: o.items.map((i) => i.recipeVersionId),
        items: o.items.map((i) => ({
          recipeVersionId: i.recipeVersionId,
          recipeSlug: i.recipeVersion.recipe.slug,
          name: i.recipeVersion.recipe.name,
          illustration: i.recipeVersion.recipe.illustration,
          svgMarkup: i.recipeVersion.recipe.svgMarkup,
          photoPath: mealPhotoPath(i.recipeVersion.recipe),
          finishedWeightGrams:
            portionOf(i.recipeVersion.portions)?.finishedWeightGrams?.toFixed(0) ?? null,
        })),
        recipeSlug: first.recipe.slug,
        name: optionDisplayName(o),
        nameEn: optionNameEn(o),
        description:
          o.items.length === 1
            ? first.recipe.description
            : o.items.map((i) => i.recipeVersion.recipe.name).join(', '),
        illustration: first.recipe.illustration,
        svgMarkup: first.recipe.svgMarkup,
        photoPath: mealPhotoPath(first.recipe),
        photoCredit: first.recipe.photoCredit,
        portionTiers: o.portionTiers,
        priceSupplement: o.priceSupplement.toFixed(2),
        defaultPriority: o.defaultPriority,
        allergens: info.allergens,
        nutrition: nutrients
          .filter((n) => totals.has(n.code))
          .map((n) => ({
            code: n.code,
            label: n.label,
            unit: n.unit,
            amount: totals.get(n.code)!.toFixed(n.decimals),
          })),
        nutritionIsEstimate: estimate,
        finishedWeightGrams: weight ? weight.toFixed(0) : null,
        storageInstructions: joinTexts(o.items.map((i) => i.recipeVersion.storageInstructions)),
        reheatingInstructions: joinTexts(o.items.map((i) => i.recipeVersion.reheatingInstructions)),
        programIds,
        inProgram: inProgram(customer?.programId ?? null, programIds),
        holdingHours: info.holdingHours,
        eligibility:
          customer && profileSafety
            ? assessOption({
                profile: customer.profile,
                profileSafety,
                recipe: info,
                modeMinHoldingHours: customer.modeMinHoldingHours,
              })
            : null,
      };
    };

    return {
      kitchenId,
      profileSafety,
      strictProgram: customer?.strictProgram ?? false,
      days: [...byDate.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, day]) => ({
          date,
          slots: poolOptions(
            slots.map((slot) => ({
              slotId: slot.id,
              code: slot.code,
              label: slot.label,
              category: slot.mealCategory,
              options: day.options
                .filter((o) => o.mealSlotId === slot.id && o.items.length > 0)
                .map(view),
            })),
          ).filter((s) => s.options.length > 0),
        })),
    };
  }
}

/** Per-recipe instructions of a combined meal, each once, in serving order. */
const joinTexts = (values: readonly (string | null)[]) => {
  const unique = [...new Set(values.filter((v): v is string => !!v?.trim()))];
  return unique.length ? unique.join(' ') : null;
};
