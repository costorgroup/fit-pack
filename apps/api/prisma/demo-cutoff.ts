// Development only: lets Phase 5 be tried today. Moves the next meal-selection cutoff of the
// DEMO kitchen (every day sharing that instant, e.g. both days of a two-day box) to one minute ago; the cutoff job
// (every minute, JOBS_ENABLED) then locks those days exactly as it would at the real cutoff.
// Nothing else is changed. Refuses to run in production.
import { PrismaPg } from '@prisma/adapter-pg';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { addDays, fromDbDate } from '../src/common/time/local-date.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { pgPoolConfig } from '../src/database/pg-pool-config.js';

if (process.env.NODE_ENV === 'production') {
  console.error('demo-cutoff is a development tool and never runs in production.');
  process.exit(1);
}
const rootEnv = resolve(import.meta.dirname, '../../../.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const prisma = new PrismaClient({
  adapter: new PrismaPg(pgPoolConfig(process.env.DATABASE_URL!, process.env.DATABASE_CA_CERT)),
});

const main = async () => {
  const kitchen = await prisma.kitchen.findFirstOrThrow({ where: { name: 'DEMO kuhinja' } });
  const next = await prisma.consumptionDay.findFirst({
    where: { kitchenId: kitchen.id, status: 'SCHEDULED', selectionCutoffAt: { gt: new Date() } },
    orderBy: { localDate: 'asc' },
  });
  if (!next) {
    process.stdout.write('No scheduled DEMO days with a future cutoff.\n');
    return;
  }
  const date = fromDbDate(next.localDate);
  const past = new Date(Date.now() - 60_000);
  const days = await prisma.consumptionDay.findMany({
    where: {
      kitchenId: kitchen.id,
      status: 'SCHEDULED',
      selectionCutoffAt: next.selectionCutoffAt,
    },
    include: { subscription: true },
  });
  await prisma.consumptionDay.updateMany({
    where: { id: { in: days.map((d) => d.id) } },
    data: { selectionCutoffAt: past, skipCutoffAt: past },
  });
  const windowIds = [
    ...new Set(
      days.flatMap((d) => Object.values(d.subscription.windows as Record<string, string>)),
    ),
  ];
  const windows = await prisma.deliveryWindowTemplate.findMany({
    where: { id: { in: windowIds } },
  });
  const dispatch = [...new Set(windows.map((w) => addDays(date, w.dayOffset)))].sort();
  const dates = [...new Set(days.map((d) => fromDbDate(d.localDate)))].sort();
  process.stdout.write(`Cutoff moved for ${days.length} day(s) on ${dates.join(', ')}.\n`);
  process.stdout.write(
    `Within a minute the cutoff job locks them; plan production for dispatch date(s): ${dispatch.join(', ')}.\n`,
  );
};

main().finally(() => prisma.$disconnect());
