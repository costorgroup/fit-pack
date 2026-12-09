import { type Prisma } from '../../generated/prisma/client.js';
import { fromDbDate, minuteLabel, type TLocalDate } from '../../common/time/local-date.js';
import type { CalendarDayDto } from './dto/calendar.dto.js';
import { optionDisplayName } from '../menus/rotation-data.js';
import type { ScheduleService } from './schedule.service.js';

type TDb = Prisma.TransactionClient;

/** One row per meal slot (component 0 carries the choice of a combined meal, ADR 025). */
export const dayInclude = {
  selections: {
    where: { component: 0 },
    include: {
      mealSlot: true,
      menuOption: {
        include: {
          items: {
            orderBy: { sortOrder: 'asc' },
            include: { recipeVersion: { include: { recipe: { select: { name: true } } } } },
          },
        },
      },
    },
    orderBy: { mealSlot: { sortOrder: 'asc' } },
  },
} satisfies Prisma.ConsumptionDayInclude;

export type TDayRow = Prisma.ConsumptionDayGetPayload<{ include: typeof dayInclude }>;

export type TDelivery = {
  deliveryDate: TLocalDate;
  windowLabel: string;
  consumptionDates: TLocalDate[];
  /** Shipment status once dispatch planned the box (null before). */
  status: string | null;
};

/** Consumption date → deliveries carrying its meals, for one subscription's active days. */
export const deliveriesFor = async (
  db: TDb,
  schedule: ScheduleService,
  subscriptionId: string,
): Promise<Map<TLocalDate, TDelivery[]>> => {
  const plan = await schedule.loadPlan(db, subscriptionId);
  const days = await db.consumptionDay.findMany({
    where: { subscriptionId, status: { in: ['SCHEDULED', 'LOCKED', 'IN_PRODUCTION', 'PACKED'] } },
    select: { localDate: true },
  });
  const drops = await schedule.drops(
    db,
    plan,
    days.map((d) => fromDbDate(d.localDate)),
  );
  const windows = await db.deliveryWindowTemplate.findMany({
    where: { id: { in: [...new Set(drops.map((d) => d.windowTemplateId))] } },
  });
  const shipments = await db.deliveryBatch.findMany({
    where: { subscriptionId, status: { not: 'CANCELLED' } },
    select: { dispatchDate: true, windowTemplateId: true, status: true },
  });
  const label = (id: string) => {
    const w = windows.find((x) => x.id === id);
    return w ? `${minuteLabel(w.startMinute)}–${minuteLabel(w.endMinute)}` : '';
  };
  const map = new Map<TLocalDate, TDelivery[]>();
  for (const drop of drops) {
    const delivery = {
      deliveryDate: drop.deliveryDate,
      windowLabel: label(drop.windowTemplateId),
      consumptionDates: drop.dates,
      status:
        shipments.find(
          (s) =>
            fromDbDate(s.dispatchDate) === drop.deliveryDate &&
            s.windowTemplateId === drop.windowTemplateId,
        )?.status ?? null,
    };
    for (const date of drop.dates) map.set(date, [...(map.get(date) ?? []), delivery]);
  }
  return map;
};

export const toDayDto = (
  day: TDayRow,
  now: Date,
  deliveries: ReadonlyMap<TLocalDate, TDelivery[]>,
): CalendarDayDto => {
  const date = fromDbDate(day.localDate);
  const scheduled = day.status === 'SCHEDULED';
  return {
    id: day.id,
    subscriptionId: day.subscriptionId,
    date,
    status: day.status,
    selectionCutoffAt: day.selectionCutoffAt.toISOString(),
    skipCutoffAt: day.skipCutoffAt.toISOString(),
    canEdit: scheduled && day.selectionCutoffAt > now,
    canSkip: scheduled && day.skipCutoffAt > now,
    canUnskip: day.status === 'SKIPPED' && day.skipCutoffAt > now,
    needsAction: day.selections.some(
      (s) => s.status === 'ACTION_REQUIRED' || s.status === 'SAFETY_REVIEW',
    ),
    deliveries: deliveries.get(date) ?? [],
    selections: day.selections.map((s) => ({
      id: s.id,
      slotCode: s.mealSlot.code,
      slotLabel: s.mealSlot.label,
      quantity: s.quantity,
      portionTier: s.portionTier,
      status: s.status,
      source: s.source,
      reason: s.reason,
      menuOptionId: s.menuOptionId,
      mealName: s.menuOption ? optionDisplayName(s.menuOption) : null,
      version: s.version,
    })),
  };
};
