import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import {
  addDays,
  daysBetween,
  fromDbDate,
  isLocalDate,
  localDateOf,
  toDbDate,
} from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { toMenuDays } from '../menus/menu-dto.mapper.js';
import { MenuViewService } from '../menus/menu-view.service.js';
import { selectionRefusal } from './calc/selection.js';
import { dayInclude, deliveriesFor, toDayDto } from './day-view.js';
import type {
  CalendarDto,
  ChangeRequestDto,
  CreateChangeRequestDto,
  DayOptionsDto,
  OverviewDto,
  SubscriptionSummaryDto,
} from './dto/calendar.dto.js';
import { RenewalService } from './renewal.service.js';
import { ScheduleService } from './schedule.service.js';

type TDb = Prisma.TransactionClient;
const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const cutoffPassed = (message?: string) =>
  new AppException('CUTOFF_PASSED', HttpStatus.CONFLICT, message);

export const subscriptionSummary = async (
  db: TDb,
  subscriptionId: string,
): Promise<SubscriptionSummaryDto> => {
  const s = await db.subscription.findUniqueOrThrow({
    where: { id: subscriptionId },
    include: { order: true, packageTemplate: true },
  });
  const counts = await db.consumptionDay.groupBy({
    by: ['status'],
    where: { subscriptionId },
    _count: true,
  });
  const count = (status: string) => counts.find((c) => c.status === status)?._count ?? 0;
  const balance = await db.entitlementEntry.aggregate({
    where: { subscriptionId },
    _sum: { quantity: true },
  });
  const last = await db.consumptionDay.findFirst({
    where: { subscriptionId, status: { in: ['SCHEDULED', 'LOCKED', 'IN_PRODUCTION', 'PACKED'] } },
    orderBy: { localDate: 'desc' },
  });
  return {
    id: s.id,
    status: s.status,
    orderNumber: s.order.number,
    packageName: s.packageTemplate.name,
    portionTier: s.portionTier,
    deliveryMode: s.deliveryMode,
    daysPerWeek: s.daysPerWeek,
    purchasedDays: s.purchasedDays,
    upcomingDays: count('SCHEDULED'),
    lockedDays: count('LOCKED') + count('IN_PRODUCTION') + count('PACKED'),
    skippedDays: count('SKIPPED'),
    unscheduledDays: balance._sum.quantity ?? 0,
    startDate: fromDbDate(s.startDate),
    lastDate: last ? fromDbDate(last.localDate) : null,
  };
};

/**
 * Customer calendar (spec §14.4): consumption days with cutoffs and deliveries, meal choice
 * with optimistic versioning, skip/unskip before cutoff (entitlements follow), and change
 * requests after cutoff. Every query is scoped to the signed-in customer.
 */
@Injectable()
export class CalendarService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: ScheduleService,
    private readonly renewals: RenewalService,
    private readonly menus: MenuViewService,
    private readonly audit: AuditService,
  ) {}

  private ownDay = async (db: TDb, userId: string, dayId: string) => {
    const day = await db.consumptionDay.findFirst({ where: { id: dayId, userId } });
    if (!day) throw notFound();
    return day;
  };

  private dayDto = async (db: TDb, dayId: string) => {
    const day = await db.consumptionDay.findUniqueOrThrow({
      where: { id: dayId },
      include: dayInclude,
    });
    return toDayDto(day, new Date(), await deliveriesFor(db, this.schedule, day.subscriptionId));
  };

  async overview(userId: string): Promise<OverviewDto> {
    const now = new Date();
    // The plan running now: the earliest active one that still has days with meals ahead
    // (a renewal is a second plan right after it, ADR 030); otherwise the latest.
    const today = localDateOf(now);
    const running = await this.prisma.subscription.findFirst({
      where: {
        userId,
        status: 'ACTIVE',
        days: {
          some: {
            status: { in: ['SCHEDULED', 'LOCKED', 'IN_PRODUCTION', 'PACKED'] },
            localDate: { gte: toDbDate(today) },
          },
        },
      },
      orderBy: { startDate: 'asc' },
    });
    const sub =
      running ??
      (await this.prisma.subscription.findFirst({
        where: { userId, status: 'ACTIVE' },
        orderBy: { createdAt: 'desc' },
      }));
    const pending = await this.prisma.order.findFirst({
      where: { userId, status: 'PENDING_PAYMENT', expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
    });
    if (!sub) {
      return {
        subscription: null,
        nextCutoff: null,
        nextDelivery: null,
        actionRequired: 0,
        pendingOrderId: pending?.id ?? null,
        renewal: null,
      };
    }
    const nextEditable = await this.prisma.consumptionDay.findFirst({
      where: { userId, status: 'SCHEDULED', selectionCutoffAt: { gt: now } },
      orderBy: { selectionCutoffAt: 'asc' },
    });
    const actionRequired = await this.prisma.mealSelection.count({
      where: {
        status: { in: ['ACTION_REQUIRED', 'SAFETY_REVIEW'] },
        consumptionDay: {
          userId,
          status: { in: ['SCHEDULED', 'LOCKED', 'IN_PRODUCTION', 'PACKED'] },
        },
      },
    });
    const deliveries = await deliveriesFor(this.prisma, this.schedule, sub.id);
    const next = [...deliveries.values()]
      .flat()
      .filter((d) => d.deliveryDate >= today)
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate))[0];
    return {
      subscription: await subscriptionSummary(this.prisma, sub.id),
      nextCutoff: nextEditable
        ? {
            date: fromDbDate(nextEditable.localDate),
            cutoffAt: nextEditable.selectionCutoffAt.toISOString(),
          }
        : null,
      nextDelivery: next ?? null,
      actionRequired,
      pendingOrderId: pending?.id ?? null,
      renewal: await this.renewals.banner(userId, sub.id, now),
    };
  }

  async calendar(userId: string, from?: string, to?: string): Promise<CalendarDto> {
    const start = from ?? addDays(localDateOf(new Date()), -7);
    const end = to ?? addDays(start, 62);
    if (
      !isLocalDate(start) ||
      !isLocalDate(end) ||
      daysBetween(start, end) < 0 ||
      daysBetween(start, end) > 93
    ) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        to: ['Raspon je najviše 93 dana.'],
      });
    }
    const subs = await this.prisma.subscription.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    const days = await this.prisma.consumptionDay.findMany({
      where: {
        userId,
        status: { not: 'CANCELLED' },
        localDate: { gte: toDbDate(start), lte: toDbDate(end) },
      },
      include: dayInclude,
      orderBy: { localDate: 'asc' },
    });
    const now = new Date();
    const deliveries = new Map<string, Awaited<ReturnType<typeof deliveriesFor>>>();
    for (const s of subs)
      deliveries.set(s.id, await deliveriesFor(this.prisma, this.schedule, s.id));
    return {
      subscriptions: await Promise.all(subs.map((s) => subscriptionSummary(this.prisma, s.id))),
      days: days.map((d) => toDayDto(d, now, deliveries.get(d.subscriptionId)!)),
    };
  }

  /** Menu of one day evaluated for the customer, with the current selection per slot. */
  async dayOptions(userId: string, dayId: string): Promise<DayOptionsDto> {
    const day = await this.ownDay(this.prisma, userId, dayId);
    const plan = await this.schedule.loadPlan(this.prisma, day.subscriptionId);
    const date = fromDbDate(day.localDate);
    const context = await this.menus.customerContext(
      userId,
      plan.programId,
      await this.schedule.modeMinHolding(this.prisma, plan.deliveryZoneId, plan.deliveryMode),
      plan.portionTier,
    );
    const view = await this.menus.publishedMenu(plan.kitchenId, date, date, context);
    const labels = new Map(
      (await this.prisma.allergen.findMany()).map((a) => [a.code, a.label] as const),
    );
    const menuDay = toMenuDays(view, labels)[0];
    const dto = await this.dayDto(this.prisma, dayId);
    const selections = await this.prisma.mealSelection.findMany({
      where: { consumptionDayId: dayId, component: 0 },
      include: { mealSlot: true },
      orderBy: { mealSlot: { sortOrder: 'asc' } },
    });
    return {
      day: dto,
      menuPublished: !!menuDay,
      slots: selections.map((s) => ({
        slotCode: s.mealSlot.code,
        slotLabel: s.mealSlot.label,
        mealCategory: s.mealSlot.mealCategory,
        selectionId: s.id,
        selectionVersion: s.version,
        selectedOptionId: s.status === 'SELECTED' ? s.menuOptionId : null,
        options: (menuDay?.slots.find((x) => x.code === s.mealSlot.code)?.options ?? []).filter(
          (o) => o.portionTiers.includes(s.portionTier),
        ),
      })),
    };
  }

  async selectMeal(
    userId: string,
    dayId: string,
    slotCode: string,
    menuOptionId: string,
    expectedVersion: number,
  ) {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const day = await this.ownDay(tx, userId, dayId);
      await this.schedule.lockSubscription(tx, day.subscriptionId);
      const fresh = await tx.consumptionDay.findUniqueOrThrow({ where: { id: dayId } });
      if (fresh.status !== 'SCHEDULED' || fresh.selectionCutoffAt <= now) {
        throw cutoffPassed(
          'Rok za izbor obroka za ovaj dan je prošao. Pošaljite zahtev za izmenu.',
        );
      }
      const selection = await tx.mealSelection.findFirst({
        where: { consumptionDayId: dayId, mealSlot: { code: slotCode }, component: 0 },
      });
      if (!selection) throw notFound();
      if (selection.version !== expectedVersion) {
        throw new AppException('VERSION_CONFLICT', HttpStatus.CONFLICT);
      }
      const plan = await this.schedule.loadPlan(tx, day.subscriptionId);
      const date = fromDbDate(fresh.localDate);
      const context = await this.menus.customerContext(
        userId,
        plan.programId,
        await this.schedule.modeMinHolding(tx, plan.deliveryZoneId, plan.deliveryMode),
      );
      // The option must be on the menu served that date (rotation day, ADR 025).
      const view = await this.menus.publishedMenu(plan.kitchenId, date, date, context, tx);
      const chosen = await tx.mealSelection.findMany({
        where: { consumptionDayId: dayId, component: 0, status: 'SELECTED' },
        select: { mealSlotId: true, menuOptionId: true },
      });
      const candidate = ScheduleService.candidates(
        view,
        date,
        selection.mealSlotId,
        new Map(chosen.map((s) => [s.mealSlotId, s.menuOptionId])),
      ).candidates.find((c) => c.optionId === menuOptionId);
      if (!candidate) {
        throw new AppException(
          'NO_APPROVED_RECIPE',
          HttpStatus.UNPROCESSABLE_ENTITY,
          'Obrok nije u meniju za ovaj dan.',
        );
      }
      const refusal = selectionRefusal(candidate, selection.portionTier);
      if (refusal) {
        throw new AppException(refusal.code, HttpStatus.UNPROCESSABLE_ENTITY, refusal.message);
      }
      // Conditional on the version: a concurrent change makes this a conflict.
      await this.schedule.writeSlot(tx, {
        consumptionDayId: dayId,
        mealSlotId: selection.mealSlotId,
        quantity: selection.quantity,
        portionTier: selection.portionTier,
        status: 'SELECTED',
        source: 'CUSTOMER',
        menuOptionId,
        recipeVersionIds: candidate.recipeVersionIds,
        reason: null,
        expectedVersion,
      });
    });
    return this.dayOptions(userId, dayId);
  }

  async skip(userId: string, dayId: string, req: Request) {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const day = await this.ownDay(tx, userId, dayId);
      await this.schedule.lockSubscription(tx, day.subscriptionId);
      const fresh = await tx.consumptionDay.findUniqueOrThrow({ where: { id: dayId } });
      if (fresh.status !== 'SCHEDULED') {
        throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Dan nije zakazan.');
      }
      if (fresh.skipCutoffAt <= now) throw cutoffPassed('Rok za pauzu ovog dana je prošao.');
      await this.skipDay(tx, dayId, 'Pauza (kupac)', userId);
      await this.schedule.rebalance(tx, day.subscriptionId, now);
      await this.audit.record(
        {
          action: 'consumption_day.skip',
          entityType: 'ConsumptionDay',
          entityId: dayId,
          actorUserId: userId,
          after: { date: fromDbDate(fresh.localDate) },
          request: req,
        },
        tx,
      );
    });
    return this.calendar(userId);
  }

  /** Releases a day's entitlement (no cutoff check: callers decide who may do this when). */
  async skipDay(tx: TDb, dayId: string, reason: string, actorUserId: string | null) {
    const moved = await tx.consumptionDay.updateMany({
      where: { id: dayId, status: { in: ['SCHEDULED', 'LOCKED'] } },
      data: { status: 'SKIPPED', skippedAt: new Date(), version: { increment: 1 } },
    });
    if (moved.count !== 1) return;
    const day = await tx.consumptionDay.findUniqueOrThrow({ where: { id: dayId } });
    await tx.entitlementEntry.create({
      data: {
        subscriptionId: day.subscriptionId,
        type: 'RELEASE',
        quantity: 1,
        consumptionDayId: dayId,
        reason,
        actorUserId,
      },
    });
  }

  async unskip(userId: string, dayId: string, req: Request) {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const day = await this.ownDay(tx, userId, dayId);
      await this.schedule.lockSubscription(tx, day.subscriptionId);
      const fresh = await tx.consumptionDay.findUniqueOrThrow({ where: { id: dayId } });
      if (fresh.status !== 'SKIPPED') {
        throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Dan nije pauziran.');
      }
      if (fresh.skipCutoffAt <= now) throw cutoffPassed('Rok za vraćanje ovog dana je prošao.');
      if ((await this.schedule.balance(tx, day.subscriptionId)) < 1) {
        // Give back the latest still-editable future day that replaced it.
        const trim = await tx.consumptionDay.findFirst({
          where: {
            subscriptionId: day.subscriptionId,
            status: 'SCHEDULED',
            id: { not: dayId },
            skipCutoffAt: { gt: now },
            localDate: { gt: fresh.localDate },
          },
          orderBy: { localDate: 'desc' },
        });
        if (!trim) throw new AppException('NO_ENTITLEMENT', HttpStatus.CONFLICT);
        await tx.consumptionDay.update({
          where: { id: trim.id },
          data: { status: 'CANCELLED', version: { increment: 1 } },
        });
        await tx.entitlementEntry.create({
          data: {
            subscriptionId: day.subscriptionId,
            type: 'RELEASE',
            quantity: 1,
            consumptionDayId: trim.id,
            reason: 'Vraćen pauziran dan; poslednji dodati dan otkazan',
            actorUserId: userId,
          },
        });
      }
      const plan = await this.schedule.loadPlan(tx, day.subscriptionId);
      const [id] = await this.schedule.scheduleDays(tx, plan, [fromDbDate(fresh.localDate)], now);
      await this.schedule.ensureSelections(tx, plan, [id!]);
      await this.schedule.syncSubscriptionReservations(tx, day.subscriptionId, now);
      await this.audit.record(
        {
          action: 'consumption_day.unskip',
          entityType: 'ConsumptionDay',
          entityId: dayId,
          actorUserId: userId,
          request: req,
        },
        tx,
      );
    });
    return this.calendar(userId);
  }

  async createChangeRequest(
    userId: string,
    dto: CreateChangeRequestDto,
  ): Promise<ChangeRequestDto> {
    let subscriptionId: string;
    if (dto.consumptionDayId) {
      subscriptionId = (await this.ownDay(this.prisma, userId, dto.consumptionDayId))
        .subscriptionId;
    } else {
      const sub = await this.prisma.subscription.findFirst({
        where: { userId, status: 'ACTIVE' },
        orderBy: { createdAt: 'desc' },
      });
      if (!sub) throw notFound();
      subscriptionId = sub.id;
    }
    const row = await this.prisma.changeRequest.create({
      data: {
        userId,
        subscriptionId,
        consumptionDayId: dto.consumptionDayId ?? null,
        category: dto.category,
        payload: (dto.payload ?? {}) as Prisma.InputJsonValue,
        message: dto.message.trim(),
      },
      include: { consumptionDay: true },
    });
    return toChangeRequestDto(row);
  }

  async changeRequests(userId: string): Promise<ChangeRequestDto[]> {
    const rows = await this.prisma.changeRequest.findMany({
      where: { userId },
      include: { consumptionDay: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map(toChangeRequestDto);
  }
}

export const toChangeRequestDto = (
  r: Prisma.ChangeRequestGetPayload<{ include: { consumptionDay: true } }>,
): ChangeRequestDto => ({
  id: r.id,
  category: r.category,
  status: r.status,
  date: r.consumptionDay ? fromDbDate(r.consumptionDay.localDate) : null,
  message: r.message,
  payload: r.payload as Record<string, unknown>,
  decisionReason: r.decisionReason,
  createdAt: r.createdAt.toISOString(),
  decidedAt: r.decidedAt?.toISOString() ?? null,
});
