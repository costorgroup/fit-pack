import { PROGRAM_CODES, type TProgramCode } from './programs.js';

export type TRotationMeal = {
  slug: string;
  programs: TProgramCode[];
  hasFish: boolean;
  hasMeat: boolean;
  /** Safe to deliver for two days ahead. */
  twoDays: boolean;
};
type TSlot = 'BREAKFAST' | 'SNACK_1' | 'LUNCH' | 'SNACK_2' | 'DINNER';
export type TRotation = Record<TSlot, string[]>[];

/** What one slot of one day must offer; every requirement is a filter and a count. */
const requirements = (main: boolean) => [
  // A choice of at least two meals for every program, one of them fit for two-day delivery.
  ...PROGRAM_CODES.map((p) => ({ need: 2, test: (m: TRotationMeal) => m.programs.includes(p) })),
  ...PROGRAM_CODES.map((p) => ({
    need: 1,
    test: (m: TRotationMeal) => m.twoDays && m.programs.includes(p),
  })),
  // "Fish or chicken": the mixed diet chooses between both at lunch and dinner.
  ...(main
    ? [
        { need: 1, test: (m: TRotationMeal) => m.hasFish && m.programs.includes('BALANCED') },
        { need: 1, test: (m: TRotationMeal) => m.hasMeat && m.programs.includes('BALANCED') },
      ]
    : []),
];

/**
 * Picks the meals of each day: the ones not served for the longest time first, as few as cover
 * every requirement. Deterministic, so running the installer again gives the same menu.
 */
export const buildRotation = (
  pools: {
    BREAKFAST: TRotationMeal[];
    LUNCH: TRotationMeal[];
    DINNER: TRotationMeal[];
    SNACK: TRotationMeal[];
  },
  days: number,
): TRotation => {
  const lastServed = new Map<string, number>();
  const pick = (pool: TRotationMeal[], main: boolean, day: number, taken: string[]): string[] => {
    const open = requirements(main);
    const chosen: TRotationMeal[] = [];
    const missing = () => open.filter((r) => chosen.filter((m) => r.test(m)).length < r.need);
    for (let left = missing(); left.length > 0; left = missing()) {
      const candidates = pool.filter(
        (m) => !chosen.includes(m) && !taken.includes(m.slug) && left.some((r) => r.test(m)),
      );
      if (candidates.length === 0)
        throw new Error(`Day ${day + 1}: not enough meals for every program`);
      const score = (m: TRotationMeal) =>
        Math.min(day - (lastServed.get(m.slug) ?? -20), 20) * 1.5 +
        left.filter((r) => r.test(m)).length;
      chosen.push(candidates.reduce((best, m) => (score(m) > score(best) ? m : best)));
    }
    // The longest unseen meal leads, so automatic choices vary from day to day.
    const age = (m: TRotationMeal) => lastServed.get(m.slug) ?? -20;
    chosen.sort((a, b) => age(a) - age(b));
    for (const m of chosen) lastServed.set(m.slug, day);
    return chosen.map((m) => m.slug);
  };
  return Array.from({ length: days }, (_, day) => {
    const BREAKFAST = pick(pools.BREAKFAST, false, day, []);
    const SNACK_1 = pick(pools.SNACK, false, day, []);
    const LUNCH = pick(pools.LUNCH, true, day, []);
    const SNACK_2 = pick(pools.SNACK, false, day, SNACK_1);
    const DINNER = pick(pools.DINNER, true, day, []);
    return { BREAKFAST, SNACK_1, LUNCH, SNACK_2, DINNER };
  });
};
