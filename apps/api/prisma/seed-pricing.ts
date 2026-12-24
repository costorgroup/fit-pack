// Phase 3 demo data (development only, labelled DEMO): kitchen safety matrix and recipe
// holding validations, delivery modes/periods/windows, programs, packages, durations, cost
// assumptions, a margin-checked published price book, a promotion and a published menu.
// Values are fictional — NOT food-safety validations, accountant-approved VAT or real prices.
import { type Prisma, type PrismaClient } from '../src/generated/prisma/client.js';
import {
  addDays,
  fromDbDate,
  isoWeekday,
  localDateOf,
  toDbDate,
} from '../src/common/time/local-date.js';
import { AuditService } from '../src/modules/audit/audit.service.js';
import { CALORIE_TIERS, type TCalorieTier } from '../src/modules/catalog/calc/calorie-levels.js';
import { dec } from '../src/modules/catalog/calc/decimal.js';
import { MenusService } from '../src/modules/menus/menus.service.js';
import { mealDays } from '../src/modules/pricing/calc/duration.js';
import { MarginService } from '../src/modules/pricing/margin.service.js';

const FROM = new Date('2026-11-01T00:00:00.000Z');
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

const ALLERGEN_CONTROLS: Record<string, 'ABSENT_FROM_SITE' | 'CONTROLLED' | 'NOT_CONTROLLED'> = {
  GLUTEN: 'CONTROLLED',
  MILK: 'CONTROLLED',
  EGGS: 'ABSENT_FROM_SITE',
  FISH: 'CONTROLLED',
  CRUSTACEANS: 'CONTROLLED',
  MOLLUSCS: 'ABSENT_FROM_SITE',
  PEANUTS: 'ABSENT_FROM_SITE',
  SOYBEANS: 'ABSENT_FROM_SITE',
  SESAME: 'ABSENT_FROM_SITE',
  LUPIN: 'ABSENT_FROM_SITE',
  SULPHITES: 'ABSENT_FROM_SITE',
  // Walnuts are portioned on an open bench: deliberately "not controlled" in the demo so the
  // blocking path can be tried. CELERY and MUSTARD stay unknown (manual review path).
  NUTS: 'NOT_CONTROLLED',
};

/** Validated holding hours per demo recipe (fictional; the real values come from HACCP). */
const HOLDING: Record<string, number> = {
  'demo-piletina-kinoa-avokado': 60,
  'demo-kinoa-salata': 60,
  'demo-piletina-spanac': 56,
  'demo-topla-kinoa-povrce': 60,
  'demo-ovsena-kasa': 30,
  'demo-jogurt-ovas': 30,
  'demo-jogurt-banana': 30,
  'demo-banana-orasi': 24,
  'demo-ovsena-vegan': 60,
  'demo-piletina-avokado-dorucak': 60,
  'demo-piletina-kinoa-dorucak': 60,
  'demo-piletina-jogurt': 30,
  'demo-losos-kinoa': 60,
  'demo-losos-avokado': 60,
  'demo-skampi-kinoa': 60,
  'demo-avokado-orasi': 60,
};

/** DEMO list price per meal (gross RSD) and multipliers; raised to the margin floor if needed. */
const MEAL_PRICE: Record<string, number> = { BREAKFAST: 420, SNACK: 240, LUNCH: 720, DINNER: 680 };
/** Bigger portions cost more, but less than in proportion: work and delivery stay the same. */
const LEVEL_FACTOR: Record<TCalorieTier, number> = {
  KCAL_1300: 0.86,
  KCAL_1600: 0.92,
  KCAL_2000: 1,
  KCAL_2600: 1.16,
  KCAL_3000: 1.28,
};
const DURATION_FACTOR: Record<string, number> = { TRIAL1: 1.1, W1: 1, W3: 0.94 };
const MODE_FACTOR: Record<string, number> = {
  DAILY: 1,
  EVERY_TWO_DAYS: 0.95,
};

const MODES = [
  {
    mode: 'DAILY' as const,
    minHoldingHours: 30,
    orderLeadHours: 36,
    description:
      'Jedna dostava sa svim obrocima za sledeći dan (veče pre) ili za isti dan (ujutru).',
    storageNote: 'Odmah u frižider (0–4 °C); pojesti do datuma na etiketi.',
    periods: [
      {
        code: 'ALL',
        name: 'Dnevna dostava',
        slots: ['BREAKFAST', 'SNACK_1', 'LUNCH', 'SNACK_2', 'DINNER'],
        windows: [
          [1080, 1200, -1],
          [1140, 1260, -1],
          [420, 540, 0],
        ],
      },
    ],
    dayOffset: -1,
  },
  {
    mode: 'EVERY_TWO_DAYS' as const,
    minHoldingHours: 54,
    orderLeadHours: 48,
    description: 'Jedna dostava za dva uzastopna dana, uveče pre prvog dana.',
    storageNote: 'Odmah u frižider (0–4 °C). Samo obroci sa potvrđenim rokom čuvanja za dva dana.',
    periods: [
      {
        code: 'ALL',
        name: 'Dostava na dva dana',
        slots: ['BREAKFAST', 'SNACK_1', 'LUNCH', 'SNACK_2', 'DINNER'],
        windows: [
          [1080, 1200, -1],
          [1140, 1260, -1],
        ],
      },
    ],
    dayOffset: -1,
  },
];

/** The first two alternate as the day's default; the rest serve the other programs. */
const MENU_OPTIONS: Record<string, string[]> = {
  BREAKFAST: [
    'demo-ovsena-kasa',
    'demo-jogurt-ovas',
    'demo-ovsena-vegan',
    'demo-piletina-avokado-dorucak',
    'demo-piletina-kinoa-dorucak',
  ],
  SNACK_1: [
    'demo-jogurt-banana',
    'demo-banana-orasi',
    'demo-avokado-orasi',
    'demo-piletina-jogurt',
  ],
  LUNCH: [
    'demo-piletina-kinoa-avokado',
    'demo-kinoa-salata',
    'demo-losos-kinoa',
    'demo-losos-avokado',
  ],
  SNACK_2: [
    'demo-banana-orasi',
    'demo-jogurt-banana',
    'demo-avokado-orasi',
    'demo-piletina-jogurt',
  ],
  DINNER: ['demo-piletina-spanac', 'demo-topla-kinoa-povrce', 'demo-skampi-kinoa'],
};
/** Programs each meal belongs to: every slot has at least one meal for each program (ADR 038). */
const MEAL_PROGRAMS: Record<string, string[]> = {
  'demo-ovsena-kasa': ['BALANCED', 'FISH', 'VEGETARIAN'],
  'demo-jogurt-ovas': ['BALANCED', 'FISH', 'VEGETARIAN'],
  'demo-ovsena-vegan': ['FISH', 'VEGAN', 'VEGETARIAN'],
  'demo-piletina-avokado-dorucak': ['KETO'],
  'demo-piletina-kinoa-dorucak': ['PROTEIN'],
  'demo-piletina-jogurt': ['PROTEIN'],
  'demo-jogurt-banana': ['BALANCED', 'FISH', 'VEGETARIAN'],
  'demo-banana-orasi': ['BALANCED', 'FISH', 'VEGAN', 'VEGETARIAN'],
  // Validated for two days as well, so every program has a snack in both delivery modes.
  'demo-avokado-orasi': ['BALANCED', 'FISH', 'VEGAN', 'VEGETARIAN', 'KETO'],
  'demo-piletina-kinoa-avokado': ['BALANCED', 'PROTEIN'],
  'demo-kinoa-salata': ['BALANCED', 'VEGAN', 'VEGETARIAN'],
  'demo-losos-kinoa': ['BALANCED', 'FISH'],
  'demo-losos-avokado': ['FISH', 'KETO'],
  'demo-piletina-spanac': ['BALANCED', 'PROTEIN', 'KETO'],
  'demo-topla-kinoa-povrce': ['BALANCED', 'VEGAN', 'VEGETARIAN'],
  'demo-skampi-kinoa': ['BALANCED', 'PROTEIN', 'FISH'],
};

const roundUp10 = (value: number) => Math.ceil(value / 10) * 10;

/** DEMO prices for every package, duration, calorie level, delivery mode and 5/7 days a week. */
const demoPriceRows = async (
  prisma: PrismaClient,
  cityId: string,
  durations: { id: string; code: string; consumptionDays: number; weeks: number | null }[],
) => {
  const margins = new MarginService(prisma as never);
  const ctx = await margins.context(cityId, new Date());
  const packages = await prisma.packageTemplate.findMany({
    where: { status: 'ACTIVE' },
    include: { slots: { include: { mealSlot: true } } },
  });
  const rows: Prisma.PackagePriceCreateManyPriceBookInput[] = [];
  for (const pkg of packages) {
    const shape = {
      id: pkg.id,
      slots: pkg.slots.map((s) => ({
        mealSlotId: s.mealSlotId,
        quantity: s.quantity,
        mealCategory: s.mealSlot.mealCategory,
      })),
    };
    const perDay = pkg.slots.reduce(
      (n, s) => n + MEAL_PRICE[s.mealSlot.mealCategory]! * s.quantity,
      0,
    );
    for (const duration of durations) {
      for (const tier of CALORIE_TIERS) {
        for (const mode of Object.keys(MODE_FACTOR)) {
          for (const daysPerWeek of [5, 7]) {
            const days = mealDays(duration, daysPerWeek);
            const list =
              perDay *
              days *
              (DURATION_FACTOR[duration.code] ?? 1) *
              MODE_FACTOR[mode]! *
              LEVEL_FACTOR[tier];
            const price = {
              vatRatePercent: dec('20'),
              portionTier: tier,
              priceGroup: 'STANDARD' as const,
              durationDays: days,
            };
            const counts = margins.counts(
              shape,
              { ...price, daysPerWeek, deliveryMode: mode },
              ctx,
            );
            const floor = margins.minGross(shape, price, counts, ctx);
            if (!floor) continue; // no approved recipe cost for this tier → no price offered
            // The floor scales with the duration too, or every price on it would cost the same per day.
            const longest = DURATION_FACTOR.W3!;
            const safe =
              Number(floor.toString()) * 1.03 * ((DURATION_FACTOR[duration.code] ?? 1) / longest);
            const gross = roundUp10(Math.max(list, safe));
            rows.push({
              packageTemplateId: pkg.id,
              durationId: duration.id,
              portionTier: tier,
              deliveryMode: mode as 'DAILY',
              daysPerWeek,
              grossAmount: gross.toFixed(2),
              vatRatePercent: '20.00',
            });
          }
        }
      }
    }
  }
  return rows;
};

/** Delivery modes with their periods and first windows; returns the meal slots by code. */
export const seedDeliveryModes = async (prisma: PrismaClient, serviceAreaId: string) => {
  const slots = new Map((await prisma.mealSlot.findMany()).map((s) => [s.code, s]));

  for (const m of MODES) {
    await prisma.deliveryModeSetting.upsert({
      where: { serviceAreaId_mode: { serviceAreaId, mode: m.mode } },
      update: {},
      create: {
        serviceAreaId,
        mode: m.mode,
        isEnabled: true,
        minHoldingHours: m.minHoldingHours,
        orderLeadHours: m.orderLeadHours,
        description: m.description,
        storageNote: m.storageNote,
      },
    });
    for (const [i, p] of m.periods.entries()) {
      const exists = await prisma.deliveryPeriod.findUnique({
        where: { serviceAreaId_mode_code: { serviceAreaId, mode: m.mode, code: p.code } },
      });
      if (exists) continue;
      await prisma.deliveryPeriod.create({
        data: {
          serviceAreaId,
          mode: m.mode,
          code: p.code,
          name: p.name,
          sortOrder: (i + 1) * 10,
          slots: { create: p.slots.map((code) => ({ mealSlotId: slots.get(code)!.id })) },
          windows: {
            create: p.windows.map(([start, end, offset]) => ({
              startMinute: start!,
              endMinute: end!,
              dayOffset: offset ?? m.dayOffset,
              weekdays: ALL_DAYS,
              maxStops: 500,
            })),
          },
        },
      });
    }
  }
  return slots;
};

export const seedPricing = async (prisma: PrismaClient) => {
  const city = await prisma.city.findUniqueOrThrow({ where: { slug: 'kragujevac' } });
  const area = await prisma.serviceArea.findFirstOrThrow({
    where: { cityId: city.id, name: 'Kragujevac — centar (DEMO)' },
  });
  const zone = await prisma.deliveryZone.findFirstOrThrow({ where: { serviceAreaId: area.id } });
  const kitchen = await prisma.kitchen.findFirstOrThrow({
    where: { cityId: city.id, name: 'DEMO kuhinja' },
  });
  // DEMO approval so the full flow can be tried locally. A real kitchen is approved only after
  // the food-safety review described in docs/food-safety.
  const demoKitchens = await prisma.kitchen.findMany({ where: { name: { startsWith: 'DEMO' } } });
  await prisma.kitchen.update({
    where: { id: kitchen.id },
    data: { isActive: true, safetyStatus: 'APPROVED' },
  });

  const allergens = await prisma.allergen.findMany();
  for (const a of allergens) {
    const control = ALLERGEN_CONTROLS[a.code];
    if (!control) continue;
    await prisma.kitchenAllergenCapability.upsert({
      where: { kitchenId_allergenId: { kitchenId: kitchen.id, allergenId: a.id } },
      update: {},
      create: {
        kitchenId: kitchen.id,
        allergenId: a.id,
        control,
        evidence: 'DEMO procena — nije HACCP validacija',
      },
    });
  }

  // The fish program brings fish and shellfish into kitchens seeded before it (ADR 038).
  await prisma.kitchenAllergenCapability.updateMany({
    where: {
      kitchenId: { in: demoKitchens.map((k) => k.id) },
      allergen: { code: { in: ['FISH', 'CRUSTACEANS'] } },
      control: 'ABSENT_FROM_SITE',
    },
    data: { control: 'CONTROLLED' },
  });

  const versions = await prisma.recipeVersion.findMany({
    where: { status: 'APPROVED' },
    include: { recipe: true },
  });
  const versionBySlug = new Map(versions.map((v) => [v.recipe.slug, v]));
  for (const [slug, hours] of Object.entries(HOLDING)) {
    const version = versionBySlug.get(slug);
    if (!version) continue;
    for (const k of demoKitchens) {
      const data = { kitchenId: k.id, recipeVersionId: version.id };
      const exists = await prisma.recipeKitchenCapability.findFirst({
        where: { ...data, revokedAt: null },
      });
      if (exists) continue;
      await prisma.recipeKitchenCapability.create({
        data: {
          ...data,
          validatedHoldingHours: hours,
          evidence: 'DEMO vrednost — nije validacija procesa',
        },
      });
    }
  }

  const slots = await seedDeliveryModes(prisma, area.id);

  // Programs, packages and durations on offer come from the migrations (ADR 029, ADR 038).

  if (!(await prisma.costAssumptionSet.findFirst({ where: { kitchenId: kitchen.id } }))) {
    await prisma.costAssumptionSet.create({
      data: {
        kitchenId: kitchen.id,
        effectiveFrom: FROM,
        laborPerMeal: '55.00',
        energyPerMeal: '9.00',
        packingPerMeal: '12.00',
        deliveryCostPerDrop: '160.00',
        paymentFeePercent: '2.00',
        wasteAllowancePercent: '5.00',
        overheadPerMeal: '40.00',
        minContributionMarginPercent: '25.00',
        note: 'DEMO pretpostavke — zameniti stvarnim troškovima',
      },
    });
  }

  // A DEMO price book per city with a kitchen: created when there is none, and replaced when the
  // open one has no prices by calorie level (ADR 038).
  const durations = await prisma.planDuration.findMany({ where: { isActive: true } });
  const cities = await prisma.city.findMany({
    where: { kitchens: { some: { name: { startsWith: 'DEMO' } } } },
  });
  for (const c of cities) {
    const open = await prisma.priceBook.findFirst({
      where: { cityId: c.id, status: 'PUBLISHED', effectiveTo: null },
      include: {
        prices: {
          where: { portionTier: { in: [...CALORIE_TIERS] } },
          select: { durationId: true },
        },
        zoneSurcharges: true,
      },
    });
    const priced = new Set(open?.prices.map((p) => p.durationId));
    if (open && durations.every((d) => priced.has(d.id))) continue;
    const rows = await demoPriceRows(prisma, c.id, durations);
    if (rows.length === 0) continue; // no approved recipe costs in this city's kitchens yet
    const surcharges = open
      ? open.zoneSurcharges.map((z) => ({
          deliveryZoneId: z.deliveryZoneId,
          amountPerDrop: z.amountPerDrop,
        }))
      : c.id === city.id
        ? [{ deliveryZoneId: zone.id, amountPerDrop: '0.00' }]
        : [];
    const now = new Date();
    // The successor starts now, or just after the open book's own start when that is later.
    const start =
      open?.effectiveFrom && open.effectiveFrom >= now
        ? new Date(open.effectiveFrom.getTime() + 60_000)
        : now;
    const book = await prisma.priceBook.create({
      data: {
        cityId: c.id,
        name: open ? `${c.name} — DEMO cenovnik (po kalorijama)` : `${c.name} — DEMO cenovnik`,
        status: 'DRAFT',
        defaultVatRatePercent: '20.00',
        notes: 'DEMO cene. PDV stopu mora potvrditi računovođa.',
        prices: { createMany: { data: rows } },
        zoneSurcharges: { create: surcharges },
      },
    });
    if (open)
      await prisma.priceBook.update({ where: { id: open.id }, data: { effectiveTo: start } });
    await prisma.priceBook.update({
      where: { id: book.id },
      data: {
        status: 'PUBLISHED',
        effectiveFrom: open ? start : FROM,
        publishedAt: now,
        publishEvaluation: { note: 'DEMO seed: every price set at or above its margin floor' },
      },
    });
  }

  await prisma.promotion.upsert({
    where: { code: 'PROBA10' },
    update: {},
    create: {
      code: 'PROBA10',
      name: 'DEMO: 10% na prvu porudžbinu',
      kind: 'PERCENT',
      value: '10.00',
      maxDiscountAmount: '1500.00',
      validFrom: FROM,
      firstOrderOnly: true,
    },
  });

  for (const k of demoKitchens) await seedMenu(prisma, k.id, versionBySlug, slots);
};

/** Combined meals of the demo rotation: several recipes served together (ADR 025). */
const COMBOS: Record<string, string[][]> = {
  LUNCH: [['demo-piletina-kinoa-avokado', 'demo-banana-orasi']],
};

/**
 * Publishes a DEMO menu: a 14-day rotation that repeats until a successor is published (ADR 025).
 * The first one runs from this week's Monday. A menu without meals by calorie level (ADR 038), or
 * one that ends, gets a successor through the real publication, which re-plans open days.
 */
const seedMenu = async (
  prisma: PrismaClient,
  kitchenId: string,
  versions: Map<string, { id: string }>,
  slots: Map<string, { id: string }>,
) => {
  const today = localDateOf(new Date());
  const current = await prisma.menuCycle.findFirst({
    where: {
      kitchenId,
      status: 'PUBLISHED',
      endDate: null,
      days: { some: { options: { some: { portionTiers: { has: 'KCAL_2000' } } } } },
    },
  });
  if (current) return;
  const earlier = await prisma.menuCycle.findFirst({
    where: { kitchenId, status: 'PUBLISHED' },
    orderBy: { startDate: 'desc' },
  });
  // Not before a menu that is already announced for a later date.
  const planned = earlier?.startDate ? addDays(fromDbDate(earlier.startDate), 1) : today;
  const tomorrow = addDays(today, 1);
  const programs = new Map((await prisma.dietProgram.findMany()).map((p) => [p.code, p.id]));
  const length = 14;
  const cycle = await prisma.menuCycle.create({
    data: { kitchenId, name: 'DEMO meni po programima (14 dana, ponavlja se)', lengthDays: length },
  });
  // A combined meal belongs to the programs all its recipes belong to.
  const tags = (slugs: readonly string[]) => ({
    create: [...programs]
      .filter(([code]) => slugs.every((slug) => MEAL_PROGRAMS[slug]?.includes(code)))
      .map(([, programId]) => ({ programId })),
  });
  for (let i = 0; i < length; i += 1) {
    const day = await prisma.menuDay.create({
      data: { menuCycleId: cycle.id, kitchenId, dayIndex: i + 1 },
    });
    for (const [slotCode, slugs] of Object.entries(MENU_OPTIONS)) {
      // Alternate the order so the "default" dish changes from day to day.
      const [a, b, ...others] = slugs;
      const ordered = i % 2 === 0 ? slugs : [b!, a!, ...others];
      const options = [...ordered.map((slug) => [slug]), ...(COMBOS[slotCode] ?? [])];
      for (const [priority, items] of options.entries()) {
        const ids = items.map((slug) => versions.get(slug)?.id);
        if (ids.some((id) => !id)) continue;
        await prisma.menuOption.create({
          data: {
            menuDayId: day.id,
            mealSlotId: slots.get(slotCode)!.id,
            portionTiers:
              items.length === 1 && items[0] === 'demo-piletina-kinoa-avokado'
                ? ['STANDARD', 'LARGE', ...CALORIE_TIERS]
                : ['STANDARD', ...CALORIE_TIERS],
            defaultPriority: (priority + 1) * 10,
            items: {
              create: ids.map((recipeVersionId, sortOrder) => ({
                recipeVersionId: recipeVersionId!,
                sortOrder,
              })),
            },
            programs: tags(items),
          },
        });
      }
    }
  }
  if (earlier) {
    const menus = new MenusService(prisma as never, new AuditService(prisma as never));
    await menus.publish(
      cycle.id,
      { startDate: planned > tomorrow ? planned : tomorrow },
      null as never,
      undefined as never,
    );
    return;
  }
  const monday = addDays(today, 1 - isoWeekday(today));
  await prisma.menuCycle.update({
    where: { id: cycle.id },
    data: { status: 'PUBLISHED', publishedAt: new Date(), startDate: toDbDate(monday) },
  });
};
