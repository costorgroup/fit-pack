/**
 * Kitchen choice with daily capacity (ADR 014). Candidates come in priority order; the first
 * kitchen whose planned meals on every date, plus the new plan's meals, stay within its daily
 * capacity is chosen. A kitchen without a capacity is not limited.
 */
export type TCapacityCandidate = { id: string; capacity: number | null };

export const pickKitchen = <T extends TCapacityCandidate>(
  candidates: readonly T[],
  load: (kitchenId: string, date: string) => number,
  dates: readonly string[],
  mealsPerDay: number,
): { kitchen: T | null; full: T[] } => {
  const full: T[] = [];
  for (const k of candidates) {
    if (k.capacity === null || dates.every((d) => load(k.id, d) + mealsPerDay <= k.capacity!)) {
      return { kitchen: k, full };
    }
    full.push(k);
  }
  return { kitchen: null, full };
};

/** Load as a share of capacity (0–1+), null when not limited. */
export const utilisation = (meals: number, capacity: number | null) =>
  capacity === null ? null : meals / capacity;
