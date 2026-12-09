import { addDays, localDateOf } from '../../common/time/local-date.js';
import { type Prisma } from '../../generated/prisma/client.js';
import { ALLERGEN_POLICY_VERSION } from '../catalog/allergen-policy.js';
import { pickKitchen } from './calc/capacity.js';
import type {
  TAllergenControl,
  TCustomerSafetyProfile,
  TRecipeSafetyInfo,
} from './calc/eligibility.js';

type TDb = Prisma.TransactionClient;

/** Customer allergens, exclusions and declaration — only ever loaded for that customer. */
export const loadCustomerSafetyProfile = async (
  db: TDb,
  userId: string,
): Promise<TCustomerSafetyProfile> => {
  const allergens = await db.customerAllergen.findMany({
    where: { userId },
    include: { allergen: true },
  });
  const exclusions = await db.customerExcludedIngredient.findMany({
    where: { userId },
    select: { ingredientId: true },
  });
  const profile = await db.customerProfile.findUnique({ where: { userId } });
  const allergenCodes = allergens.map((a) => a.allergen.code);
  return {
    // An allergen list always counts as a declaration, whatever the stored answer says.
    declaration:
      allergenCodes.length > 0 && profile?.allergenDeclaration !== 'NEEDS_FOLLOW_UP'
        ? 'DECLARED'
        : (profile?.allergenDeclaration ?? null),
    allergenCodes,
    policyAccepted: profile?.allergenPolicyVersion === ALLERGEN_POLICY_VERSION,
    excludedIngredientIds: new Set(exclusions.map((e) => e.ingredientId)),
  };
};

export const loadKitchenControls = async (
  db: TDb,
  kitchenId: string,
): Promise<Map<string, TAllergenControl>> => {
  const rows = await db.kitchenAllergenCapability.findMany({
    where: { kitchenId },
    include: { allergen: { select: { code: true } } },
  });
  return new Map(rows.map((r) => [r.allergen.code, r.control]));
};

/**
 * Safety data per approved recipe version for one kitchen: latest allergen snapshot, every
 * ingredient reachable through sub-recipes (optional lines included), and the active
 * validated holding time in that kitchen.
 */
export const loadRecipeSafety = async (
  db: TDb,
  versionIds: readonly string[],
  kitchenId: string,
): Promise<Map<string, TRecipeSafetyInfo>> => {
  const ids = [...new Set(versionIds)];
  if (ids.length === 0) return new Map();

  // Sequential on purpose: `db` may be an interactive transaction (one connection).
  const snapshots = await db.recipeAllergenSnapshot.findMany({
    where: { recipeVersionId: { in: ids } },
    orderBy: { createdAt: 'desc' },
  });
  const capabilities = await db.recipeKitchenCapability.findMany({
    where: { recipeVersionId: { in: ids }, kitchenId, revokedAt: null },
  });

  // Breadth-first walk through sub-recipe lines (approved versions are frozen, no cycles).
  const direct = new Map<string, { ingredients: [string, string][]; subs: string[] }>();
  let frontier = ids;
  while (frontier.length > 0) {
    const lines = await db.recipeIngredient.findMany({
      where: { recipeVersionId: { in: frontier } },
      select: {
        recipeVersionId: true,
        subRecipeVersionId: true,
        ingredient: { select: { id: true, name: true } },
      },
    });
    for (const id of frontier) direct.set(id, { ingredients: [], subs: [] });
    for (const line of lines) {
      const entry = direct.get(line.recipeVersionId)!;
      if (line.ingredient) entry.ingredients.push([line.ingredient.id, line.ingredient.name]);
      if (line.subRecipeVersionId) entry.subs.push(line.subRecipeVersionId);
    }
    frontier = [...new Set(lines.flatMap((l) => l.subRecipeVersionId ?? []))].filter(
      (id) => !direct.has(id),
    );
  }
  const collect = (id: string, seen = new Set<string>()): Map<string, string> => {
    const out = new Map<string, string>();
    if (seen.has(id)) return out;
    seen.add(id);
    const entry = direct.get(id);
    if (!entry) return out;
    for (const [ingredientId, name] of entry.ingredients) out.set(ingredientId, name);
    for (const sub of entry.subs) for (const [k, v] of collect(sub, seen)) out.set(k, v);
    return out;
  };

  const result = new Map<string, TRecipeSafetyInfo>();
  for (const id of ids) {
    const snapshot = snapshots.find((s) => s.recipeVersionId === id);
    result.set(id, {
      allergens: snapshot
        ? {
            contains: snapshot.contains,
            mayContain: snapshot.mayContain,
            crossContact: snapshot.crossContact,
          }
        : null,
      ingredients: collect(id),
      holdingHours:
        capabilities.find((c) => c.recipeVersionId === id)?.validatedHoldingHours ?? null,
    });
  }
  return result;
};

/** Active kitchen serving a service area (lowest priority first). */
export const kitchenForServiceArea = async (db: TDb, serviceAreaId: string) => {
  const link = await db.kitchenServiceArea.findFirst({
    where: { serviceAreaId, kitchen: { isActive: true } },
    orderBy: { priority: 'asc' },
    include: { kitchen: true },
  });
  return link?.kitchen ?? null;
};

/** Active kitchens serving a service area, in priority order (lowest first). */
export const kitchensForServiceArea = async (db: TDb, serviceAreaId: string) =>
  (
    await db.kitchenServiceArea.findMany({
      where: { serviceAreaId, kitchen: { isActive: true } },
      orderBy: { priority: 'asc' },
      include: { kitchen: true },
    })
  ).map((l) => l.kitchen);

/** Planned meals (portions) per kitchen and consumption date for active meal days. */
export const kitchenLoads = async (
  db: TDb,
  kitchenIds: readonly string[],
  dates: readonly string[],
) => {
  const out = new Map<string, number>();
  if (!kitchenIds.length || !dates.length) return out;
  const rows = await db.$queryRaw<{ kitchenId: string; date: string; meals: number }[]>`
    SELECT d."kitchenId", d."localDate"::text AS date, COALESCE(SUM(s.quantity), 0)::int AS meals
    FROM consumption_day d JOIN meal_selection s ON s."consumptionDayId" = d.id
    WHERE d."kitchenId" = ANY(${[...kitchenIds]}::uuid[])
      AND d."localDate" = ANY(${[...dates]}::date[])
      AND d.status IN ('SCHEDULED', 'LOCKED', 'IN_PRODUCTION', 'PACKED')
    GROUP BY 1, 2`;
  for (const r of rows) out.set(`${r.kitchenId}|${r.date}`, r.meals);
  return out;
};

/**
 * The kitchen that will cook for an address (ADR 014): the first active kitchen of the
 * service area, in priority order, with room for `mealsPerDay` on every date.
 */
export const chooseKitchen = async (
  db: TDb,
  serviceAreaId: string,
  dates: readonly string[],
  mealsPerDay: number,
) => {
  const kitchens = await kitchensForServiceArea(db, serviceAreaId);
  const loads = await kitchenLoads(
    db,
    kitchens.map((k) => k.id),
    dates,
  );
  const result = pickKitchen(
    kitchens.map((k) => ({ ...k, capacity: k.dailyCapacityPortions })),
    (id, date) => loads.get(`${id}|${date}`) ?? 0,
    dates,
    mealsPerDay,
  );
  return { kitchen: result.kitchen, full: result.full, hasCandidates: kitchens.length > 0 };
};

/**
 * Kitchen whose menu a customer should see: their active plan's kitchen, otherwise the first
 * kitchen of the area with room in the next two weeks (what a new quote would choose).
 */
export const kitchenForCustomer = async (
  db: TDb,
  userId: string,
  serviceAreaId: string,
  now: Date = new Date(),
) => {
  const sub = await db.subscription.findFirst({
    where: { userId, status: 'ACTIVE', kitchen: { isActive: true } },
    orderBy: { activatedAt: 'desc' },
    include: { kitchen: true },
  });
  if (sub) return sub.kitchen;
  const today = localDateOf(now);
  const dates = Array.from({ length: 14 }, (_, i) => addDays(today, i + 2));
  const choice = await chooseKitchen(db, serviceAreaId, dates, 1);
  return choice.kitchen ?? (await kitchenForServiceArea(db, serviceAreaId));
};
