// Checkout rules (demo seed and `pnpm db:setup`): payment methods switched on for the development
// adapter (no money moves), cutoff policies and holiday closures for a kitchen.
// Holiday dates are a starting point — operations must confirm the kitchen's working days.
import { type PrismaClient } from '../src/generated/prisma/client.js';
import { toDbDate } from '../src/common/time/local-date.js';

const HOLIDAYS: [string, string][] = [
  ['2027-01-01', 'Nova godina'],
  ['2027-01-02', 'Nova godina'],
  ['2027-01-07', 'Božić'],
  ['2027-02-15', 'Sretenje'],
  ['2027-02-16', 'Sretenje'],
  ['2027-04-30', 'Vaskrs (Veliki petak)'],
  ['2027-05-01', 'Praznik rada'],
  ['2027-05-02', 'Vaskrs'],
  ['2027-05-03', 'Vaskrs (ponedeljak)'],
];

export const seedCheckout = async (prisma: PrismaClient, kitchenId: string) => {
  for (const method of ['CARD', 'IPS', 'COD'] as const) {
    const row = await prisma.paymentMethodConfig.findUnique({ where: { method } });
    if (row && !row.isEnabled && !row.updatedById) {
      await prisma.paymentMethodConfig.update({ where: { method }, data: { isEnabled: true } });
    }
  }
  // Demo windows created before Phase 4 had 40 stops; repeated test runs book the same dates.
  await prisma.deliveryWindowTemplate.updateMany({
    where: {
      maxStops: 40,
      deliveryPeriod: { serviceArea: { name: 'Kragujevac — centar (DEMO)' } },
    },
    data: { maxStops: 500 },
  });
  if (!(await prisma.cutoffPolicy.findFirst({ where: { kitchenId } }))) {
    const from = new Date('2026-11-01T00:00:00Z');
    await prisma.cutoffPolicy.createMany({
      data: [
        {
          kitchenId,
          operation: 'MEAL_SELECTION',
          leadDays: 2,
          localMinute: 14 * 60,
          effectiveFrom: from,
        },
        {
          kitchenId,
          operation: 'SKIP_DAY',
          leadDays: 2,
          localMinute: 14 * 60,
          effectiveFrom: from,
        },
        {
          kitchenId,
          operation: 'DELIVERY_WINDOW_CHANGE',
          leadDays: 1,
          localMinute: 12 * 60,
          effectiveFrom: from,
        },
        {
          kitchenId,
          operation: 'ADDRESS_CHANGE',
          leadDays: 1,
          localMinute: 12 * 60,
          effectiveFrom: from,
        },
      ],
    });
  }
  for (const [date, reason] of HOLIDAYS) {
    await prisma.kitchenClosure.upsert({
      where: { kitchenId_localDate: { kitchenId, localDate: toDbDate(date) } },
      update: {},
      create: {
        kitchenId,
        localDate: toDbDate(date),
        reason: `${reason} (proveriti)`,
      },
    });
  }
};
