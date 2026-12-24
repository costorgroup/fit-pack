import type { TMenuOption, TPublicMenu, TPublicPlans } from '@fitpack/api-client';
import { isOffered } from '@/lib/diet';

/** A drawing of a plate stands in for a missing photo (ADR 039); the home page leaves those out. */
const hasPhoto = (option: TMenuOption) =>
  !!option.photoPath && !option.photoPath.endsWith('/bez-fotografije.jpg');

/** No programs on a dish = every diet has it. */
const dietsOf = (option: TMenuOption) => option.programIds?.length || 99;

/**
 * Up to `count` different dishes of a diet that have a photo, one meal of the day after another.
 * Dishes that few diets share come first, so each diet starts with what is typical for it.
 */
export const pickDishes = (menu: TPublicMenu | null, programId: string | undefined, count = 10) => {
  const bySlot = new Map<string, Map<string, TMenuOption>>();
  for (const slot of (menu?.days ?? []).flatMap((d) => d.slots)) {
    const dishes = bySlot.get(slot.mealCategory) ?? new Map<string, TMenuOption>();
    bySlot.set(slot.mealCategory, dishes);
    for (const option of slot.options)
      if (hasPhoto(option) && isOffered(option, programId)) dishes.set(option.name, option);
  }
  const queues = [...bySlot.values()].map((dishes) =>
    [...dishes.values()].sort((a, b) => dietsOf(a) - dietsOf(b)),
  );
  const longest = Math.max(0, ...queues.map((q) => q.length));
  return Array.from({ length: longest }, (_, i) => queues.flatMap((q) => q[i] ?? []))
    .flat()
    .slice(0, count);
};

/** Lowest price per day of the full-day package for one day, a week and three weeks. */
export const lowestPerDay = (plans: TPublicPlans | null) => {
  const lowest = new Map<number, string>();
  const prices = (plans?.plans ?? []).filter((p) => p.kind === 'FULL_DAY').flatMap((p) => p.prices);
  for (const { consumptionDays, daysPerWeek, perDay } of prices) {
    // Five weekdays are a week too: 5 → 7 and 15 → 21.
    const days = consumptionDays === 1 ? 1 : (consumptionDays / daysPerWeek) * 7;
    const current = lowest.get(days);
    if (!current || Number(perDay) < Number(current)) lowest.set(days, perDay);
  }
  return [...lowest].sort(([a], [b]) => a - b).map(([days, perDay]) => ({ days, perDay }));
};
