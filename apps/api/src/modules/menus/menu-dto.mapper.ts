import type { TProfileSafety } from './calc/eligibility.js';
import type { MenuDayDto, ProfileSafetyDto } from './dto/menu.dto.js';
import type { TMenuView } from './menu-view.service.js';
import { optionReasonMessage, profileReasonMessage } from './messages.js';

/** Maps the internal menu view to public DTOs with allergen labels and Serbian reasons. */
export const toMenuDays = (view: TMenuView, labels: ReadonlyMap<string, string>): MenuDayDto[] => {
  const named = (codes: readonly string[]) =>
    codes.map((code) => ({ code, label: labels.get(code) ?? code }));
  return view.days.map((day) => ({
    date: day.date,
    slots: day.slots.map((slot) => ({
      code: slot.code,
      label: slot.label,
      mealCategory: slot.category,
      choose: 1,
      options: slot.options.map((o) => ({
        optionId: o.optionId,
        recipeSlug: o.recipeSlug,
        name: o.name,
        nameEn: o.nameEn,
        description: o.description,
        items: o.items.map((i) => ({
          recipeSlug: i.recipeSlug,
          name: i.name,
          illustration: i.illustration,
          svgMarkup: i.svgMarkup,
          photoPath: i.photoPath,
          finishedWeightGrams: i.finishedWeightGrams,
        })),
        illustration: o.illustration,
        svgMarkup: o.svgMarkup,
        photoPath: o.photoPath,
        photoCredit: o.photoCredit,
        inProgram: o.inProgram,
        programIds: o.programIds,
        portionTiers: o.portionTiers,
        priceSupplement: o.priceSupplement,
        contains: named(o.allergens?.contains ?? []),
        mayContain: named(o.allergens?.mayContain ?? []),
        crossContact: named(o.allergens?.crossContact ?? []),
        allergenDataComplete: o.allergens !== null,
        nutrition: o.nutrition,
        nutritionIsEstimate: o.nutritionIsEstimate,
        finishedWeightGrams: o.finishedWeightGrams,
        storageInstructions: o.storageInstructions,
        reheatingInstructions: o.reheatingInstructions,
        eligibility: o.eligibility
          ? {
              status: o.eligibility.status,
              reasons: o.eligibility.reasons.map((r) => ({
                code: r.code,
                message: optionReasonMessage(r, labels),
              })),
            }
          : null,
      })),
    })),
  }));
};

export const toProfileSafety = (
  safety: TProfileSafety,
  labels: ReadonlyMap<string, string>,
): ProfileSafetyDto => ({
  status: safety.status,
  reasons: safety.reasons.map((r) => ({ code: r.code, message: profileReasonMessage(r, labels) })),
});
