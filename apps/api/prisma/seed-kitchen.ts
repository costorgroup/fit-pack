// Phase 5 demo data (development only): storage locations and an opening stock count for the
// DEMO kitchen. Chicken breast, avocado and the large box are deliberately short so the
// requisition screen proposes a purchase order. Unit costs come from the preferred supplier
// offer (same rule as recipe costing). Runs once: skipped when the kitchen already has lots.
import { type PrismaClient } from '../src/generated/prisma/client.js';
import { addDays, localDateOf, toDbDate } from '../src/common/time/local-date.js';
import { chooseOffer, offerUnitCost } from '../src/modules/catalog/calc/cost.js';
import { dec } from '../src/modules/catalog/calc/decimal.js';
import { ingredientInclude, toIngredientInfo } from '../src/modules/catalog/loader.js';

const LOCATIONS = [
  { code: 'HLAD-1', name: 'Hladnjača 0–4 °C', minTempC: '0.0', maxTempC: '4.0' },
  { code: 'FRIZ-1', name: 'Zamrzivač −18 °C', minTempC: '-25.0', maxTempC: '-18.0' },
  { code: 'SUVO-1', name: 'Suvi magacin', minTempC: '10.0', maxTempC: '25.0' },
] as const;

/** Shelf life and location by category name (demo values; real lots carry the supplier date). */
const BY_CATEGORY: Record<
  string,
  { days: number | null; location: (typeof LOCATIONS)[number]['code'] }
> = {
  'Meso i riba': { days: 4, location: 'HLAD-1' },
  'Mleko i jaja': { days: 8, location: 'HLAD-1' },
  Povrće: { days: 5, location: 'HLAD-1' },
  Voće: { days: 6, location: 'HLAD-1' },
  Žitarice: { days: 240, location: 'SUVO-1' },
  'Orašasti plodovi i semenke': { days: 120, location: 'SUVO-1' },
  'Ulja i masti': { days: 300, location: 'SUVO-1' },
  'Začini i dodaci': { days: 365, location: 'SUVO-1' },
  Ostalo: { days: 180, location: 'SUVO-1' },
};

const SHORT: Record<string, string> = {
  'DEMO-CHICKEN-BREAST': '1500',
  'DEMO-AVOCADO': '3',
};
const DEFAULT_QTY = { G: '6000', ML: '5000', PIECE: '40' } as const;

const PACKAGING_QTY: Record<string, string> = {
  'DEMO-BOX-750': '300',
  'DEMO-BOX-1000': '12',
  'DEMO-LID': '400',
  'DEMO-CUP-120': '300',
};

export const seedStorage = async (prisma: PrismaClient, kitchenId: string) => {
  const locations = new Map<string, string>();
  for (const l of LOCATIONS) {
    const row = await prisma.storageLocation.upsert({
      where: { kitchenId_code: { kitchenId, code: l.code } },
      create: { kitchenId, ...l },
      update: {},
    });
    locations.set(l.code, row.id);
  }
  return locations;
};

export const seedKitchen = async (prisma: PrismaClient) => {
  const kitchen = await prisma.kitchen.findFirstOrThrow({ where: { name: 'DEMO kuhinja' } });
  const locations = await seedStorage(prisma, kitchen.id);
  if (await prisma.stockLot.findFirst({ where: { kitchenId: kitchen.id } })) return;

  const now = new Date();
  const today = localDateOf(now);
  const lotCode = (sku: string) =>
    `OPEN-${today.replaceAll('-', '')}-${sku.replace('DEMO-', '')}`.slice(0, 80);
  const ingredients = await prisma.ingredient.findMany({
    where: { sku: { startsWith: 'DEMO-' } },
    include: ingredientInclude(now),
  });
  for (const row of ingredients) {
    const info = toIngredientInfo(row);
    const chosen = chooseOffer(info);
    if (!chosen) continue;
    const rule = BY_CATEGORY[row.category.name] ?? BY_CATEGORY.Ostalo!;
    const quantity = SHORT[row.sku] ?? DEFAULT_QTY[row.canonicalUnit];
    await prisma.stockLot.create({
      data: {
        kitchenId: kitchen.id,
        ingredientId: row.id,
        supplierId: chosen.offer.supplierId,
        lotCode: lotCode(row.sku),
        receivedAt: now,
        expiryDate: rule.days === null ? null : toDbDate(addDays(today, rule.days)),
        receivedQuantity: quantity,
        unitCost: offerUnitCost(chosen.offer, info).toFixed(6),
        storageLocationId: locations.get(rule.location)!,
        movements: {
          create: {
            kitchenId: kitchen.id,
            type: 'RECEIPT',
            quantity,
            reason: 'DEMO početno stanje (popis)',
          },
        },
      },
    });
  }

  const packaging = await prisma.packagingSku.findMany({
    where: { code: { in: Object.keys(PACKAGING_QTY) } },
    include: { prices: { orderBy: { validFrom: 'desc' }, take: 1 } },
  });
  for (const p of packaging) {
    const quantity = PACKAGING_QTY[p.code]!;
    await prisma.stockLot.create({
      data: {
        kitchenId: kitchen.id,
        packagingSkuId: p.id,
        supplierId: p.prices[0]?.supplierId ?? null,
        lotCode: lotCode(p.code),
        receivedAt: now,
        receivedQuantity: quantity,
        unitCost: dec(p.prices[0]?.unitAmount ?? 0).toFixed(6),
        storageLocationId: locations.get('SUVO-1')!,
        movements: {
          create: {
            kitchenId: kitchen.id,
            type: 'RECEIPT',
            quantity,
            reason: 'DEMO početno stanje (popis)',
          },
        },
      },
    });
  }
};
