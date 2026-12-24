/* eslint-disable no-console -- a command-line script reports to the terminal */
// Publishes the price list of ADR 040 for one city: `pnpm db:prices [city-slug]`.
// Needs the real menu (`pnpm db:menu`). A book with this name is published only once.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { pgPoolConfig } from '../../src/database/pg-pool-config.js';
import { AuditService } from '../../src/modules/audit/audit.service.js';
import { CALORIE_TIERS } from '../../src/modules/catalog/calc/calorie-levels.js';
import { mealDays } from '../../src/modules/pricing/calc/duration.js';
import { PRICE_GROUPS } from '../../src/modules/pricing/calc/price-group.js';
import { MODE_ORDER, OFFERED_DAYS } from '../../src/modules/pricing/labels.js';
import { MarginService } from '../../src/modules/pricing/margin.service.js';
import { PriceBooksService } from '../../src/modules/pricing/price-books.service.js';
import { COSTS, PRICE_LIST } from './price-list.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg(pgPoolConfig(process.env.DATABASE_URL!, process.env.DATABASE_CA_CERT)),
});

const main = async () => {
  const city = await prisma.city.findUniqueOrThrow({
    where: { slug: process.argv[2] ?? 'kragujevac' },
  });
  if (!(await prisma.recipe.findUnique({ where: { slug: 'tofu-saksuka' } })))
    throw new Error('Install the menu first: pnpm db:menu');
  const name = `${city.name} — cenovnik po ishrani i kalorijama`;
  if (await prisma.priceBook.findFirst({ where: { cityId: city.id, name, status: 'PUBLISHED' } })) {
    console.log(`"${name}" is already published.`);
    return;
  }
  const margins = new MarginService(prisma as never);
  const kitchen = await margins.primaryKitchen(city.id);
  if (!kitchen) throw new Error(`${city.name} has no kitchen`);
  await prisma.costAssumptionSet.create({
    data: {
      ...COSTS,
      kitchenId: kitchen.id,
      effectiveFrom: new Date(),
      note: 'PROCENA za oko 40 kupaca dnevno — zameniti stvarnim troškovima',
    },
  });
  const books = new PriceBooksService(prisma as never, new AuditService(prisma as never), margins);
  const [packages, durations] = await Promise.all([
    prisma.packageTemplate.findMany({ where: { status: 'ACTIVE' } }),
    prisma.planDuration.findMany({ where: { isActive: true } }),
  ]);
  const previous = await prisma.priceBook.findFirst({
    where: { cityId: city.id, status: 'PUBLISHED', effectiveTo: null },
    include: { zoneSurcharges: true },
  });
  const book = await prisma.priceBook.create({
    data: {
      cityId: city.id,
      name,
      defaultVatRatePercent: '20',
      zoneSurcharges: {
        create: previous?.zoneSurcharges.map(({ deliveryZoneId, amountPerDrop }) => ({
          deliveryZoneId,
          amountPerDrop,
        })),
      },
      prices: {
        create: packages.flatMap((pkg) =>
          durations.flatMap((duration) => {
            const code = duration.code as 'W1';
            return CALORIE_TIERS.flatMap((portionTier) =>
              PRICE_GROUPS.flatMap((priceGroup) => {
                const perDay = PRICE_LIST[pkg.kind][priceGroup][portionTier][code];
                if (!perDay) throw new Error(`No price for the duration ${duration.code}`);
                return MODE_ORDER.flatMap((deliveryMode) =>
                  OFFERED_DAYS.map((daysPerWeek) => ({
                    packageTemplateId: pkg.id,
                    durationId: duration.id,
                    portionTier,
                    priceGroup,
                    deliveryMode,
                    daysPerWeek,
                    grossAmount: String(perDay * mealDays(duration, daysPerWeek)),
                    vatRatePercent: '20',
                  })),
                );
              }),
            );
          }),
        ),
      },
    },
  });
  const { marginSummary, prices } = await books.get(book.id);
  const percent = prices.map((p) => Number(p.margin.contributionPercent));
  console.log(name, prices.length, marginSummary, Math.min(...percent), Math.max(...percent));
  // Without the override permission: a price below the minimum margin stops the publication.
  await books.publish(
    book.id,
    { effectiveFrom: new Date().toISOString() } as never,
    { userId: null as never, permissions: new Set() },
    undefined as never,
  );
  console.log('published');
};

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
