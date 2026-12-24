import { type Prisma } from '../../generated/prisma/client.js';
import { fromDbDate, toDbDate, type TLocalDate } from '../../common/time/local-date.js';
import { resolveDates, type TRotation } from './calc/rotation.js';
import type { TRecipeSafetyInfo } from './calc/eligibility.js';

type TDb = Prisma.TransactionClient;

export const toRotation = (c: {
  id: string;
  lengthDays: number;
  startDate: Date | null;
  endDate: Date | null;
}): TRotation | null =>
  c.startDate
    ? {
        id: c.id,
        lengthDays: c.lengthDays,
        startDate: fromDbDate(c.startDate),
        endDate: c.endDate ? fromDbDate(c.endDate) : null,
      }
    : null;

/** Published rotations of a kitchen that serve at least one date of `from … to`. */
export const publishedRotations = async (
  db: TDb,
  kitchenId: string,
  from: TLocalDate,
  to: TLocalDate,
): Promise<TRotation[]> => {
  const rows = await db.menuCycle.findMany({
    where: {
      kitchenId,
      status: 'PUBLISHED',
      startDate: { lte: toDbDate(to) },
      OR: [{ endDate: null }, { endDate: { gte: toDbDate(from) } }],
    },
    select: { id: true, lengthDays: true, startDate: true, endDate: true },
  });
  return rows.flatMap((r) => toRotation(r) ?? []);
};

/** Everything a menu view needs about an option and its recipes. */
export const menuOptionInclude = {
  programs: { select: { programId: true } },
  items: {
    orderBy: { sortOrder: 'asc' },
    include: {
      recipeVersion: {
        include: {
          recipe: true,
          portions: { include: { nutritionSnapshots: { orderBy: { createdAt: 'desc' } } } },
        },
      },
    },
  },
} satisfies Prisma.MenuOptionInclude;

export type TMenuOptionRow = Prisma.MenuOptionGetPayload<{ include: typeof menuOptionInclude }>;

const dayInclude = {
  options: { orderBy: [{ defaultPriority: 'asc' }], include: menuOptionInclude },
} satisfies Prisma.MenuDayInclude;

export type TResolvedMenuDay = Prisma.MenuDayGetPayload<{ include: typeof dayInclude }>;

/**
 * The rotation day served on each date of `from … to` by a kitchen's published menus
 * (dates without a menu, or with an unavailable day, are left out).
 */
export const menuDaysByDate = async (
  db: TDb,
  kitchenId: string,
  from: TLocalDate,
  to: TLocalDate,
): Promise<Map<TLocalDate, TResolvedMenuDay>> => {
  const rotations = await publishedRotations(db, kitchenId, from, to);
  const out = new Map<TLocalDate, TResolvedMenuDay>();
  if (rotations.length === 0) return out;
  const dates = resolveDates(rotations, from, to);
  // Only the rotation days these dates need (a 20-day menu read for one date loads one day).
  const needed = new Map<string, Set<number>>();
  for (const at of dates.values()) {
    needed.set(at.rotationId, (needed.get(at.rotationId) ?? new Set()).add(at.dayIndex));
  }
  if (needed.size === 0) return out;
  const days = await db.menuDay.findMany({
    where: {
      isAvailable: true,
      OR: [...needed].map(([menuCycleId, indexes]) => ({
        menuCycleId,
        dayIndex: { in: [...indexes] },
      })),
    },
    include: dayInclude,
  });
  const byKey = new Map(days.map((d) => [`${d.menuCycleId}|${d.dayIndex}`, d]));
  for (const [date, at] of dates) {
    const day = byKey.get(`${at.rotationId}|${at.dayIndex}`);
    if (day) out.set(date, day);
  }
  return out;
};

/** Customer-facing name: the staff's name, or the recipes joined with " + ". */
export const optionDisplayName = (option: {
  name: string | null;
  items: { recipeVersion: { recipe: { name: string } } }[];
}) => option.name?.trim() || option.items.map((i) => i.recipeVersion.recipe.name).join(' + ');

/** English name for the website; null unless every dish of the option has one (ADR 044). */
export const optionNameEn = (option: {
  items: { recipeVersion: { recipe: { nameEn: string | null } } }[];
}) => {
  const names = option.items.map((i) => i.recipeVersion.recipe.nameEn);
  return names.every(Boolean) ? names.join(' + ') : null;
};

/**
 * Safety of a multi-recipe option: union of allergens (missing data on any recipe = missing),
 * all ingredients, and the shortest validated holding time (any unvalidated = unvalidated).
 */
export const combineSafety = (
  infos: readonly (TRecipeSafetyInfo | undefined)[],
): TRecipeSafetyInfo => {
  const known = infos.filter((i): i is TRecipeSafetyInfo => !!i);
  const missing = known.length !== infos.length || known.length === 0;
  const union = (key: 'contains' | 'mayContain' | 'crossContact') =>
    [...new Set(known.flatMap((i) => i.allergens?.[key] ?? []))].sort();
  const ingredients = new Map<string, string>();
  for (const i of known) for (const [k, v] of i.ingredients) ingredients.set(k, v);
  const holding = known.map((i) => i.holdingHours);
  return {
    allergens:
      missing || known.some((i) => !i.allergens)
        ? null
        : {
            contains: union('contains'),
            mayContain: union('mayContain'),
            crossContact: union('crossContact'),
          },
    ingredients,
    holdingHours:
      missing || holding.some((h) => h === null) ? null : Math.min(...(holding as number[])),
  };
};
