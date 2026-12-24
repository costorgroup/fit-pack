/* eslint-disable no-console -- a command-line script reports to the terminal */
// Installs the real menu (ADR 039) and removes the DEMO one: `pnpm db:menu` (`--dry-run` only
// reports). Safe to run again: existing recipes stay, changed prices become new price rows.
import { resolve } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { pgPoolConfig } from '../../src/database/pg-pool-config.js';
import { addDays, fromDbDate, localDateOf } from '../../src/common/time/local-date.js';
import { DISHES_EN } from '../english/dishes.js';
import { AuditService } from '../../src/modules/audit/audit.service.js';
import { CALORIE_TIERS, calorieMultiplier } from '../../src/modules/catalog/calc/calorie-levels.js';
import {
  analyzeRecipeVersion,
  approvalProblems,
  approveVersion,
} from '../../src/modules/catalog/recipe-analysis.js';
import { MenusService } from '../../src/modules/menus/menus.service.js';
import {
  INGREDIENTS,
  PACKAGING,
  type TIngredientKey,
  type TMenuIngredient,
} from './ingredients.js';
import { holdingHours, ROTATION, ROTATION_DAYS } from './plan.js';
import { macros, programsOf } from './programs.js';
import { RECIPES, type TMenuRecipe } from './recipes.js';

const BATCH = 10;
const MENU_NAME = 'Jelovnik po ishranama (14 dana, ponavlja se)';
const PRICE_DATE = new Date('2026-12-17T00:00:00.000Z');
// The word DEMO keeps these entries on the launch-readiness list until they are confirmed.
const UNCONFIRMED = 'DEMO predlog — nije HACCP validacija; potvrditi pre prodaje';
const SUPPLIERS = {
  METRO: {
    name: 'Metro Cash & Carry Kragujevac',
    leadTimeDays: 1,
    notes: 'Cene iz javnog cenovnika od 17.12.2026.',
  },
  CENOTEKA: {
    name: 'Maloprodaja (cene sa Cenoteke)',
    leadTimeDays: 1,
    notes: 'Maloprodajne cene; dogovoriti veleprodaju.',
  },
  ONLINE: {
    name: 'Online prodavnice',
    leadTimeDays: 4,
    notes: 'Cene sa sajtova prodavnica, decembar 2026.',
  },
  ESTIMATE: {
    name: 'Procena (nema ponude)',
    leadTimeDays: 2,
    notes: 'Zameniti stvarnom ponudom dobavljača.',
  },
} as const;

/** Demo ingredients customers may have excluded → what replaces them on the real menu. */
const REPLACES: Record<string, TIngredientKey[]> = {
  'DEMO-CHICKEN-BREAST': ['CHICKEN'],
  'DEMO-TURKEY': ['TURKEY'],
  'DEMO-SALMON': ['SALMON', 'TROUT', 'SMOKED_TROUT'],
  'DEMO-SHRIMP': ['SHRIMP'],
  'DEMO-QUINOA': ['QUINOA'],
  'DEMO-AVOCADO': ['AVOCADO'],
  'DEMO-CHERRY-TOMATO': ['CHERRY_TOMATO', 'TOMATO', 'PASSATA'],
  'DEMO-SPINACH': ['SPINACH', 'BABY_SPINACH'],
  'DEMO-YOGURT': ['GREEK_YOGURT', 'PROTEIN_YOGURT'],
  'DEMO-MILK': ['GREEK_YOGURT', 'PROTEIN_YOGURT', 'COOKING_CREAM'],
  'DEMO-GARLIC': ['GARLIC'],
  'DEMO-DILL': ['HERBS'],
  'DEMO-LEMON': ['LEMON'],
  'DEMO-OATS': ['OATS', 'OAT_MILK'],
  'DEMO-BANANA': ['BANANA'],
  'DEMO-HONEY': ['HONEY'],
  'DEMO-WALNUTS': ['WALNUTS'],
  'DEMO-CINNAMON': ['CINNAMON'],
  'DEMO-OLIVE-OIL': ['OLIVE_OIL'],
  'DEMO-BLACK-PEPPER': ['BLACK_PEPPER'],
};
/** Picture tiles of "foods I do not eat": what people really avoid, not every spice. */
const TILES: TIngredientKey[] = [
  'CHICKEN',
  'TURKEY',
  'BEEF',
  'SALMON',
  'TROUT',
  'HAKE',
  'TUNA',
  'SHRIMP',
  'SQUID',
  'EGG',
  'WHITE_CHEESE',
  'COTTAGE',
  'GREEK_YOGURT',
  'TOFU',
  'CHICKPEAS',
  'AVOCADO',
  'MUSHROOMS',
  'EGGPLANT',
  'BROCCOLI',
  'CAULIFLOWER',
  'SPINACH',
  'PEPPER',
  'CUCUMBER',
  'ONION',
  'GARLIC',
  'OLIVES',
  'BEET',
  'SWEET_POTATO',
  'BANANA',
  'MANGO',
  'RASPBERRIES',
  'WALNUTS',
  'OATS',
  'QUINOA',
];

const dryRun = process.argv.includes('--dry-run');
const prisma = new PrismaClient({
  adapter: new PrismaPg(pgPoolConfig(process.env.DATABASE_URL!, process.env.DATABASE_CA_CERT)),
});
const sku = (key: string) => `NAM-${key.replaceAll('_', '-')}`;
const net = (price: number, vat: number) => price / (1 + vat / 100);

const installSuppliers = async () => {
  const ids = {} as Record<keyof typeof SUPPLIERS, string>;
  for (const [key, data] of Object.entries(SUPPLIERS)) {
    const row =
      (await prisma.supplier.findFirst({ where: { name: data.name } })) ??
      (await prisma.supplier.create({ data }));
    ids[key as keyof typeof SUPPLIERS] = row.id;
  }
  return ids;
};

const installIngredients = async (suppliers: Record<string, string>) => {
  const allergens = new Map((await prisma.allergen.findMany()).map((a) => [a.code, a.id]));
  const ids = new Map<string, string>();
  for (const [key, item] of Object.entries(INGREDIENTS) as [TIngredientKey, TMenuIngredient][]) {
    const amount = net(item.price, item.vat).toFixed(2);
    const price = {
      amount,
      vatRatePercent: item.vat.toFixed(2),
      sourceDocument: `${item.product} — ${item.price} RSD sa PDV-om`.slice(0, 200),
    };
    const tile = TILES.indexOf(key);
    const onboarding = {
      illustration: item.picture ?? null,
      showInOnboarding: tile >= 0,
      onboardingSortOrder: tile >= 0 ? (tile + 1) * 10 : 1000,
    };
    const existing = await prisma.ingredient.findUnique({
      where: { sku: sku(key) },
      include: {
        supplierItems: {
          include: { prices: { where: { validTo: null }, orderBy: { validFrom: 'desc' } } },
        },
      },
    });
    if (existing) {
      ids.set(key, existing.id);
      await prisma.ingredient.update({ where: { id: existing.id }, data: onboarding });
      const offer = existing.supplierItems[0];
      const current = offer?.prices[0];
      if (offer && current && current.amount.toFixed(2) !== amount) {
        const now = new Date();
        await prisma.supplierPrice.update({ where: { id: current.id }, data: { validTo: now } });
        await prisma.supplierPrice.create({
          data: { ...price, supplierIngredientId: offer.id, validFrom: now },
        });
      }
      continue;
    }
    const category = await prisma.ingredientCategory.upsert({
      where: { name: item.category },
      create: { name: item.category },
      update: {},
    });
    const [kcal, fat, saturated, carbs, sugars, fibre, protein, salt] = item.per100;
    const values = {
      ENERGY_KJ: Math.round(kcal * 4.184),
      ENERGY_KCAL: kcal,
      FAT: fat,
      SATURATED_FAT: saturated,
      CARBOHYDRATE: carbs,
      SUGARS: sugars,
      FIBER: fibre,
      PROTEIN: protein,
      SALT: salt,
    };
    const created = await prisma.ingredient.create({
      data: {
        sku: sku(key),
        name: item.name,
        categoryId: category.id,
        canonicalUnit: item.piece ? 'PIECE' : 'G',
        pieceWeightG: item.piece ?? null,
        defaultEdibleYield: item.yield.toFixed(4),
        ...onboarding,
        // Typical declarations of this kind of product; each needs its supplier's own label.
        allergensReviewedAt: new Date(),
        allergens: {
          create: (item.allergens ?? []).map((code) => ({
            allergenId: allergens.get(code)!,
            relation: 'CONTAINS' as const,
            evidence: 'DEMO: tipična deklaracija — proveriti etiketu dobavljača',
          })),
        },
        nutrition: {
          create: {
            version: 1,
            basis: 'PER_100G',
            source: 'Generička procena — zameniti deklaracijom dobavljača',
            isEstimate: true,
            values: {
              create: Object.entries(values).map(([nutrientCode, value]) => ({
                nutrientCode,
                amount: value.toString(),
              })),
            },
          },
        },
        supplierItems: {
          create: {
            supplierId: suppliers[item.source]!,
            description: item.product.slice(0, 200),
            packQuantity: item.pack.toString(),
            packUnit: item.piece ? 'PIECE' : 'G',
            isPreferred: true,
            prices: { create: { ...price, validFrom: PRICE_DATE } },
          },
        },
      },
    });
    ids.set(key, created.id);
  }
  return ids;
};

const installPackaging = async (suppliers: Record<string, string>) => {
  const ids = new Map<string, string>();
  for (const [key, p] of Object.entries(PACKAGING)) {
    const row =
      (await prisma.packagingSku.findUnique({ where: { code: p.code } })) ??
      (await prisma.packagingSku.create({
        data: {
          code: p.code,
          name: p.name,
          material: p.material,
          foodContactApproved: true,
          prices: {
            create: {
              unitAmount: net(p.price, 20).toFixed(4),
              vatRatePercent: '20.00',
              validFrom: PRICE_DATE,
              supplierId: suppliers[p.source]!,
              sourceDocument: `${p.product} — ${p.price} RSD sa PDV-om`,
            },
          },
        },
      }));
    ids.set(key, row.id);
  }
  return ids;
};

/** Cups for creamy snacks, otherwise the smallest box the finished weight fits in. */
const packagingFor = (recipe: TMenuRecipe, grams: number): (keyof typeof PACKAGING)[] => {
  if (
    /^(cia-(?!cinija|malina)|jogurt-(?!keto)|tiramisu|cizkejk-casa)/.test(recipe.slug) &&
    grams <= 200
  )
    return ['CUP', 'CUP_LID', 'LABEL'];
  return [grams <= 400 ? 'BOX_S' : grams <= 620 ? 'BOX_M' : 'BOX_L', 'LABEL'];
};

const STORAGE = 'Čuvati u frižideru na 0–4 °C i pojesti do datuma na etiketi.';
const REHEAT =
  'Izvaditi delove koji se jedu hladni. Zagrejati u mikrotalasnoj 2–3 minuta ili u rerni 12 minuta na 160 °C, dok jelo ne bude vruće i u sredini.';

const photos = (): Record<string, { file: string; credit: string | null }> => {
  const path = resolve(import.meta.dirname, 'photos.json');
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
};

const installRecipes = async (ingredients: Map<string, string>, packaging: Map<string, string>) => {
  const pictures = photos();
  const versions = new Map<string, string>();
  for (const r of RECIPES) {
    const photo = pictures[r.slug];
    const face = {
      name: r.name,
      description: r.description,
      photoFile: photo?.file ?? null,
      photoCredit: photo?.credit?.slice(0, 200) ?? null,
    };
    const existing = await prisma.recipe.findUnique({
      where: { slug: r.slug },
      include: { versions: { where: { status: 'APPROVED' } } },
    });
    if (existing) {
      await prisma.recipe.update({ where: { id: existing.id }, data: face });
      if (existing.versions[0]) versions.set(r.slug, existing.versions[0].id);
      continue;
    }
    const m = macros(r);
    const portions = [
      { tier: 'STANDARD' as const, multiplier: 1 },
      ...CALORIE_TIERS.map((tier) => ({
        tier,
        multiplier: calorieMultiplier(tier, r.meal, m.kcal)!,
      })),
    ];
    const quality = r.warm
      ? 'Temperatura u jezgru ≥ 75 °C; hlađenje do ≤ 4 °C u roku od 2 sata.'
      : 'Toplotno obrađeni sastojci: jezgro ≥ 75 °C. Slagati i čuvati na ≤ 4 °C.';
    const recipe = await prisma.recipe.create({
      data: {
        slug: r.slug,
        nameEn: DISHES_EN[r.slug],
        mealCategory: r.meal,
        illustration: 'plate',
        ...face,
        versions: {
          create: {
            version: 1,
            plannedServingCount: BATCH,
            yieldFactor: (m.finishedGrams / m.rawGrams).toFixed(4),
            storageInstructions: STORAGE,
            reheatingInstructions: r.warm ? REHEAT : null,
            lines: {
              create: r.lines.map(([key, grams], sortOrder) => ({
                sortOrder,
                ingredientId: ingredients.get(key)!,
                quantity: (grams * BATCH).toString(),
                unit: 'G' as const,
              })),
            },
            steps: {
              create: r.steps.map((instruction, index) => ({
                sequence: index + 1,
                instruction,
                qualityCheck: index === r.steps.length - 1 ? quality : null,
              })),
            },
            portions: {
              create: portions.map(({ tier, multiplier }) => {
                const grams = m.finishedGrams * multiplier;
                return {
                  tier,
                  multiplier: multiplier.toFixed(4),
                  finishedWeightGrams: grams.toFixed(0),
                  packaging: {
                    create: packagingFor(r, grams).map((key) => ({
                      packagingSkuId: packaging.get(key)!,
                      quantity: '1',
                    })),
                  },
                };
              }),
            },
          },
        },
      },
      include: { versions: true },
    });
    const versionId = recipe.versions[0]!.id;
    await prisma.recipeVersion.update({
      where: { id: versionId },
      data: { status: 'IN_REVIEW', submittedAt: new Date() },
    });
    const asOf = new Date();
    const problems = approvalProblems(
      'IN_REVIEW',
      r.lines.length,
      await analyzeRecipeVersion(prisma, versionId, asOf),
      {
        allergensReviewed: true,
        nutritionReviewed: true,
        packagingReviewed: true,
        foodSafetyReviewed: true,
      },
    );
    if (problems.length) throw new Error(`${r.slug} cannot be approved: ${problems.join(', ')}`);
    await prisma.$transaction((tx) =>
      approveVersion(tx, {
        versionId,
        actorId: null,
        note: 'Uvoz jelovnika. Deklaracije, rokovi čuvanja i probno kuvanje tek treba potvrditi.',
        asOf,
      }),
    );
    versions.set(r.slug, versionId);
  }
  return versions;
};

/** Holding proposals and an allergen matrix that no longer calls new allergens "absent". */
const prepareKitchen = async (kitchenId: string, versions: Map<string, string>) => {
  for (const r of RECIPES) {
    const data = { kitchenId, recipeVersionId: versions.get(r.slug)! };
    if (await prisma.recipeKitchenCapability.findFirst({ where: { ...data, revokedAt: null } }))
      continue;
    await prisma.recipeKitchenCapability.create({
      data: { ...data, validatedHoldingHours: holdingHours(r), evidence: UNCONFIRMED },
    });
  }
  const used = new Set(
    RECIPES.flatMap((r) =>
      r.lines.flatMap(([key]) => (INGREDIENTS[key] as TMenuIngredient).allergens ?? []),
    ),
  );
  const data = {
    control: 'NOT_CONTROLLED' as const,
    evidence: 'DEMO: novi jelovnik koristi ovaj alergen, a postupak odvajanja nije potvrđen',
  };
  for (const allergen of await prisma.allergen.findMany({ where: { code: { in: [...used] } } })) {
    const where = { kitchenId_allergenId: { kitchenId, allergenId: allergen.id } };
    const row = await prisma.kitchenAllergenCapability.findUnique({ where });
    if (!row)
      await prisma.kitchenAllergenCapability.create({
        data: { kitchenId, allergenId: allergen.id, ...data },
      });
    else if (row.control === 'ABSENT_FROM_SITE')
      await prisma.kitchenAllergenCapability.update({ where, data });
  }
};

const installMenu = async (kitchenId: string, versions: Map<string, string>) => {
  if (
    await prisma.menuCycle.findFirst({ where: { kitchenId, name: MENU_NAME, status: 'PUBLISHED' } })
  )
    return null;
  const slots = new Map((await prisma.mealSlot.findMany()).map((s) => [s.code, s.id]));
  const programs = new Map((await prisma.dietProgram.findMany()).map((p) => [p.code, p.id]));
  const bySlug = new Map(RECIPES.map((r) => [r.slug, r]));
  const cycle = await prisma.menuCycle.create({
    data: { kitchenId, name: MENU_NAME, lengthDays: ROTATION_DAYS },
  });
  for (const [index, day] of ROTATION.entries()) {
    await prisma.menuDay.create({
      data: {
        menuCycleId: cycle.id,
        kitchenId,
        dayIndex: index + 1,
        options: {
          create: Object.entries(day).flatMap(([slot, slugs]) =>
            slugs.map((slug, priority) => ({
              mealSlotId: slots.get(slot)!,
              portionTiers: ['STANDARD' as const, ...CALORIE_TIERS],
              defaultPriority: (priority + 1) * 10,
              items: { create: [{ recipeVersionId: versions.get(slug)! }] },
              programs: {
                create: programsOf(bySlug.get(slug)!).map((code) => ({
                  programId: programs.get(code)!,
                })),
              },
            })),
          ),
        },
      },
    });
  }
  // After today, after any menu already announced and after every day the kitchen has locked.
  const latest = await prisma.menuCycle.findFirst({
    where: { kitchenId, status: 'PUBLISHED' },
    orderBy: { startDate: 'desc' },
  });
  const locked = await prisma.consumptionDay.findFirst({
    where: { kitchenId, status: { not: 'SCHEDULED' } },
    orderBy: { localDate: 'desc' },
  });
  const startDate = [
    addDays(localDateOf(new Date()), 1),
    ...(latest?.startDate ? [addDays(fromDbDate(latest.startDate), 1)] : []),
    ...(locked ? [addDays(fromDbDate(locked.localDate), 1)] : []),
  ]
    .sort()
    .at(-1)!;
  const menus = new MenusService(prisma as never, new AuditService(prisma as never));
  await menus.publish(cycle.id, { startDate }, null as never, undefined as never);
  return startDate;
};

/** Takes the DEMO menu out of use; what was ordered and cooked under it stays as history. */
const removeDemo = async (ingredients: Map<string, string>) => {
  const report = { recipesRetired: 0, draftsDeleted: 0, exclusionsMoved: 0, ingredientsHidden: 0 };
  // A customer who avoided a demo ingredient keeps avoiding its replacement.
  const exclusions = await prisma.customerExcludedIngredient.findMany({
    where: { ingredient: { sku: { in: Object.keys(REPLACES) } } },
    include: { ingredient: true },
  });
  for (const e of exclusions) {
    for (const key of REPLACES[e.ingredient.sku]!) {
      const id = { userId: e.userId, ingredientId: ingredients.get(key)! };
      const done = await prisma.customerExcludedIngredient.upsert({
        where: { userId_ingredientId: id },
        create: { ...id, reason: e.reason, recordedAt: e.recordedAt },
        update: {},
      });
      if (done) report.exclusionsMoved += 1;
    }
  }
  // Published menus and approved recipes are locked by the database (ADR 024): the demo menus end
  // where the new one starts, and their recipes are retired so nobody can use them again.
  const retired = await prisma.recipeVersion.updateMany({
    where: { recipe: { slug: { startsWith: 'demo-' } }, status: 'APPROVED' },
    data: { status: 'RETIRED', retiredAt: new Date() },
  });
  report.recipesRetired = retired.count;
  // A demo draft was never used, so it can go entirely.
  const unused = {
    slug: { startsWith: 'demo-' },
    versions: { every: { status: 'DRAFT' as const } },
  };
  await prisma.recipeVersion.deleteMany({ where: { recipe: unused } });
  const drafts = await prisma.recipe.deleteMany({ where: unused });
  report.draftsDeleted = drafts.count;
  const hidden = await prisma.ingredient.updateMany({
    where: { sku: { startsWith: 'DEMO-' }, deletedAt: null },
    data: { deletedAt: new Date(), isActive: false, showInOnboarding: false },
  });
  report.ingredientsHidden = hidden.count;
  return report;
};

const main = async () => {
  if (dryRun) {
    console.log(
      `${RECIPES.length} recipes, ${Object.keys(INGREDIENTS).length} ingredients, ${ROTATION_DAYS} days`,
    );
    return;
  }
  const suppliers = await installSuppliers();
  const ingredients = await installIngredients(suppliers);
  const packaging = await installPackaging(suppliers);
  const versions = await installRecipes(ingredients, packaging);
  for (const kitchen of await prisma.kitchen.findMany({
    where: { name: { startsWith: 'DEMO' }, city: { isActive: true } },
  })) {
    await prepareKitchen(kitchen.id, versions);
    console.log(kitchen.name, 'menu from', await installMenu(kitchen.id, versions));
  }
  console.log(await removeDemo(ingredients));
};

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
