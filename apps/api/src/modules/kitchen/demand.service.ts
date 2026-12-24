import { Injectable } from '@nestjs/common';
import { type Prisma } from '../../generated/prisma/client.js';
import { addDays, fromDbDate, toDbDate, type TLocalDate } from '../../common/time/local-date.js';
import { ACTIVE_DAY_STATUSES, ScheduleService } from '../subscriptions/schedule.service.js';
import { type TPortionTier } from '../catalog/calc/calorie-levels.js';

type TDb = Prisma.TransactionClient;

/** One meal selection that leaves the kitchen on the dispatch date. */
export type TDemandSelection = {
  selectionId: string;
  selectionStatus: string;
  selectionReason: string | null;
  productionBatchId: string | null;
  quantity: number;
  portionTier: TPortionTier;
  recipeVersionId: string | null;
  recipeName: string | null;
  slotId: string;
  slotCode: string;
  slotLabel: string;
  consumptionDayId: string;
  dayStatus: string;
  consumptionDate: TLocalDate;
  subscriptionId: string;
  userId: string;
  customer: string;
  orderNumber: string;
  windowTemplateId: string;
  deliveryDate: TLocalDate;
};

/**
 * Production demand for a dispatch date (ADR 011). A meal is produced on the day it is
 * delivered, so a dispatch date collects every drop delivered that day: same-day and
 * evening-before windows, and both days of a two-day box. Drops are computed over each
 * subscription's whole active schedule exactly like window reservations, so pairing never
 * disagrees with what the customer sees.
 */
@Injectable()
export class DemandService {
  constructor(private readonly schedule: ScheduleService) {}

  async dispatch(db: TDb, kitchenId: string, date: TLocalDate): Promise<TDemandSelection[]> {
    // Window offsets are 0 or −1 and a box covers at most two days: consumption ∈ [D, D+2].
    const nearby = await db.consumptionDay.findMany({
      where: {
        kitchenId,
        status: { in: [...ACTIVE_DAY_STATUSES] },
        localDate: { gte: toDbDate(date), lte: toDbDate(addDays(date, 2)) },
      },
      select: { subscriptionId: true },
    });
    const subscriptionIds = [...new Set(nearby.map((d) => d.subscriptionId))].sort();
    const result: TDemandSelection[] = [];
    for (const subscriptionId of subscriptionIds) {
      const plan = await this.schedule.loadPlan(db, subscriptionId);
      const days = await db.consumptionDay.findMany({
        where: { subscriptionId, status: { in: [...ACTIVE_DAY_STATUSES] } },
        include: {
          selections: {
            include: { mealSlot: true, recipeVersion: { include: { recipe: true } } },
            orderBy: { mealSlot: { sortOrder: 'asc' } },
          },
          subscription: {
            include: { order: true, user: { include: { customerProfile: true } } },
          },
        },
      });
      const drops = (
        await this.schedule.drops(
          db,
          plan,
          days.map((d) => fromDbDate(d.localDate)),
        )
      ).filter((d) => d.deliveryDate === date);
      if (drops.length === 0) continue;
      const windows = await db.deliveryWindowTemplate.findMany({
        where: { id: { in: drops.map((d) => d.windowTemplateId) } },
        include: { deliveryPeriod: { include: { slots: true } } },
      });
      for (const drop of drops) {
        const window = windows.find((w) => w.id === drop.windowTemplateId);
        // Several periods per day (MULTIPLE_DAILY): each drop carries only its period's slots.
        const periodSlots =
          plan.deliveryMode === 'MULTIPLE_DAILY' && window
            ? new Set(window.deliveryPeriod.slots.map((s) => s.mealSlotId))
            : null;
        for (const day of days.filter((d) => drop.dates.includes(fromDbDate(d.localDate)))) {
          const sub = day.subscription;
          for (const s of day.selections) {
            if (periodSlots && !periodSlots.has(s.mealSlotId)) continue;
            result.push({
              selectionId: s.id,
              selectionStatus: s.status,
              selectionReason: s.reason,
              productionBatchId: s.productionBatchId,
              quantity: s.quantity,
              portionTier: s.portionTier,
              recipeVersionId: s.recipeVersionId,
              recipeName: s.recipeVersion?.recipe.name ?? null,
              slotId: s.mealSlotId,
              slotCode: s.mealSlot.code,
              slotLabel: s.mealSlot.label,
              consumptionDayId: day.id,
              dayStatus: day.status,
              consumptionDate: fromDbDate(day.localDate),
              subscriptionId,
              userId: day.userId,
              customer: sub.user.customerProfile?.displayName ?? sub.user.email,
              orderNumber: sub.order.number,
              windowTemplateId: drop.windowTemplateId,
              deliveryDate: drop.deliveryDate,
            });
          }
        }
      }
    }
    return result;
  }
}
