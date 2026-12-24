/* eslint-disable no-console -- a command-line script reports to the terminal */
// Delivery at launch (ADR 044): `pnpm db:delivery [city-slug]`. One delivery a day in four
// windows; up to 5 km from the centre included, from 5 to 10 km for a surcharge. Safe to run
// again. Existing subscriptions keep their delivery mode and window.
import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from '../../src/generated/prisma/client.js';
import { pgPoolConfig } from '../../src/database/pg-pool-config.js';
import { AuditService } from '../../src/modules/audit/audit.service.js';
import { boundingBox, circleZone, type TPolygon } from '../../src/modules/geography/geo.js';
import { MarginService } from '../../src/modules/pricing/margin.service.js';
import {
  effectivePriceBook,
  PriceBooksService,
} from '../../src/modules/pricing/price-books.service.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg(pgPoolConfig(process.env.DATABASE_URL!, process.env.DATABASE_CA_CERT)),
});

const INNER_KM = 5;
const OUTER_KM = 10;
/** The ring starts a little inside the inner circle, so no address falls between the two. */
const OVERLAP_KM = 0.05;
const INNER_NAME = `Do ${INNER_KM} km od centra`;
const OUTER_NAME = `Od ${INNER_KM} do ${OUTER_KM} km od centra`;
/** Gross RSD per delivery, one a day: 500 / 700 a week, 1500 / 2100 for three weeks (owner). */
const OUTER_SURCHARGE = '100.00';
const MAX_STOPS = 500;
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];
/** [start hour, end hour, day offset]: −1 = the evening before, 0 = the morning of the day. */
const WINDOWS = [
  [18, 20, -1],
  [20, 22, -1],
  [8, 10, 0],
  [10, 12, 0],
] as const;

const saveZone = async (
  serviceAreaId: string,
  existingId: string | undefined,
  zone: { name: string; priority: number; geometry: TPolygon },
) => {
  const box = boundingBox(zone.geometry);
  const data = {
    ...box,
    name: zone.name,
    priority: zone.priority,
    geometry: zone.geometry as unknown as Prisma.InputJsonValue,
    isActive: true,
  };
  return existingId
    ? prisma.deliveryZone.update({ where: { id: existingId }, data })
    : prisma.deliveryZone.create({ data: { ...data, serviceAreaId } });
};

const main = async () => {
  const city = await prisma.city.findUniqueOrThrow({
    where: { slug: process.argv[2] ?? 'kragujevac' },
  });
  const area = await prisma.serviceArea.findFirstOrThrow({
    where: { cityId: city.id, status: 'ACTIVE' },
    include: { zones: { orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }] } },
    orderBy: { createdAt: 'asc' },
  });

  // The first zone becomes the inner circle: saved addresses keep pointing at it.
  const center = { lat: city.centerLat.toNumber(), lng: city.centerLng.toNumber() };
  const outerBefore = area.zones.find((z) => z.name === OUTER_NAME);
  const innerBefore = area.zones.find((z) => z !== outerBefore);
  await saveZone(area.id, innerBefore?.id, {
    name: INNER_NAME,
    priority: 10,
    geometry: circleZone(center, INNER_KM),
  });
  const outer = await saveZone(area.id, outerBefore?.id, {
    name: OUTER_NAME,
    priority: 20,
    geometry: circleZone(center, OUTER_KM, INNER_KM - OVERLAP_KM),
  });

  await prisma.deliveryModeSetting.updateMany({
    where: { serviceAreaId: area.id },
    data: { isEnabled: false },
  });
  await prisma.deliveryModeSetting.update({
    where: { serviceAreaId_mode: { serviceAreaId: area.id, mode: 'DAILY' } },
    data: { isEnabled: true },
  });
  const period = await prisma.deliveryPeriod.findFirstOrThrow({
    where: { serviceAreaId: area.id, mode: 'DAILY' },
    include: { windows: true },
  });
  const offered = WINDOWS.map(([from, to, dayOffset]) => ({
    startMinute: from * 60,
    endMinute: to * 60,
    dayOffset,
  }));
  const isSame = (a: (typeof offered)[number], b: (typeof offered)[number]) =>
    a.startMinute === b.startMinute && a.endMinute === b.endMinute && a.dayOffset === b.dayOffset;
  for (const window of offered) {
    const existing = period.windows.find((w) => isSame(w as (typeof offered)[number], window));
    if (existing) {
      await prisma.deliveryWindowTemplate.update({
        where: { id: existing.id },
        data: { isActive: true },
      });
    } else {
      await prisma.deliveryWindowTemplate.create({
        data: { ...window, deliveryPeriodId: period.id, weekdays: ALL_DAYS, maxStops: MAX_STOPS },
      });
    }
  }
  await prisma.deliveryWindowTemplate.updateMany({
    where: {
      deliveryPeriodId: period.id,
      NOT: { OR: offered },
    },
    data: { isActive: false },
  });

  // A published price book never changes: the surcharge comes with a copy of it.
  const book = await effectivePriceBook(prisma, city.id, new Date());
  if (!book) throw new Error('No price book in force: run pnpm db:prices first');
  const has = await prisma.zoneSurcharge.findUnique({
    where: { priceBookId_deliveryZoneId: { priceBookId: book.id, deliveryZoneId: outer.id } },
  });
  if (has?.amountPerDrop.toFixed(2) !== OUTER_SURCHARGE) {
    const system = null as never;
    const request = undefined as never;
    const books = new PriceBooksService(
      prisma as never,
      new AuditService(prisma as never),
      new MarginService(prisma as never),
    );
    const copy = await books.create(
      {
        cityId: city.id,
        name: `${city.name} — cenovnik, preko ${INNER_KM} km +${Number(OUTER_SURCHARGE)} RSD`,
        defaultVatRatePercent: book.defaultVatRatePercent.toFixed(2),
        cloneFromId: book.id,
      },
      system,
      request,
    );
    await books.setSurcharge(copy.id, outer.id, OUTER_SURCHARGE, system, request);
    await books.publish(
      copy.id,
      { effectiveFrom: new Date().toISOString() } as never,
      { userId: system, permissions: new Set() },
      request,
    );
  }
  console.log(`${city.name}: ${INNER_NAME}, ${OUTER_NAME} (+${OUTER_SURCHARGE} RSD), 4 windows`);
};

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
