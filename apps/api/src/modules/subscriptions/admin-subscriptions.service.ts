import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { fromDbDate, isLocalDate, toDbDate } from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { MenuViewService } from '../menus/menu-view.service.js';
import { CalendarService, subscriptionSummary, toChangeRequestDto } from './calendar.service.js';
import { selectionRefusal } from './calc/selection.js';
import { dayInclude, deliveriesFor, toDayDto } from './day-view.js';
import type {
  AdminChangeRequestDto,
  AdminSubscriptionDetailDto,
  AdminSubscriptionPageDto,
  AdminSubscriptionSummaryDto,
  CreateClosureDto,
  CreateCutoffPolicyDto,
  KitchenScheduleDto,
} from './dto/calendar.dto.js';
import { ScheduleService } from './schedule.service.js';

type TDb = Prisma.TransactionClient;
const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);

const crInclude = {
  consumptionDay: true,
  user: { select: { email: true } },
} satisfies Prisma.ChangeRequestInclude;

const toAdminCr = (
  r: Prisma.ChangeRequestGetPayload<{ include: typeof crInclude }>,
): AdminChangeRequestDto => ({
  ...toChangeRequestDto(r),
  customerEmail: r.user.email,
  subscriptionId: r.subscriptionId,
  consumptionDayId: r.consumptionDayId,
});

/** Staff view of subscriptions, exceptions and kitchen schedule rules (spec §15.2, §10.2). */
@Injectable()
export class AdminSubscriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: ScheduleService,
    private readonly calendar: CalendarService,
    private readonly menus: MenuViewService,
    private readonly audit: AuditService,
  ) {}

  private summary = async (db: TDb, id: string): Promise<AdminSubscriptionSummaryDto> => {
    const s = await db.subscription.findUniqueOrThrow({
      where: { id },
      include: { user: { include: { customerProfile: true } }, kitchen: true },
    });
    return {
      ...(await subscriptionSummary(db, id)),
      customerEmail: s.user.email,
      customerName: s.user.customerProfile?.displayName ?? null,
      kitchenName: s.kitchen.name,
      actionRequired: await db.mealSelection.count({
        where: {
          status: { in: ['ACTION_REQUIRED', 'SAFETY_REVIEW'] },
          consumptionDay: {
            subscriptionId: id,
            status: { in: ['SCHEDULED', 'LOCKED', 'IN_PRODUCTION', 'PACKED'] },
          },
        },
      }),
    };
  };

  async list(query: { search?: string; page?: number }): Promise<AdminSubscriptionPageDto> {
    const page = Math.max(1, query.page ?? 1);
    const where: Prisma.SubscriptionWhereInput = query.search?.trim()
      ? {
          OR: [
            { user: { email: { contains: query.search.trim(), mode: 'insensitive' } } },
            { order: { number: { contains: query.search.trim().toUpperCase() } } },
          ],
        }
      : {};
    const [rows, total] = [
      await this.prisma.subscription.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * 25,
        take: 25,
        select: { id: true },
      }),
      await this.prisma.subscription.count({ where }),
    ];
    const items: AdminSubscriptionSummaryDto[] = [];
    for (const r of rows) items.push(await this.summary(this.prisma, r.id));
    return { items, total };
  }

  async detail(id: string): Promise<AdminSubscriptionDetailDto> {
    const sub = await this.prisma.subscription.findUnique({ where: { id } });
    if (!sub) throw notFound();
    const [days, ledger, requests] = [
      await this.prisma.consumptionDay.findMany({
        where: { subscriptionId: id },
        include: dayInclude,
        orderBy: { localDate: 'asc' },
      }),
      await this.prisma.entitlementEntry.findMany({
        where: { subscriptionId: id },
        include: { consumptionDay: true },
        orderBy: { createdAt: 'asc' },
      }),
      await this.prisma.changeRequest.findMany({
        where: { subscriptionId: id },
        include: crInclude,
        orderBy: { createdAt: 'desc' },
      }),
    ];
    const deliveries = await deliveriesFor(this.prisma, this.schedule, id);
    const now = new Date();
    return {
      ...(await this.summary(this.prisma, id)),
      orderId: sub.orderId,
      balance: await this.schedule.balance(this.prisma, id),
      ledger: ledger.map((e) => ({
        id: e.id,
        type: e.type,
        quantity: e.quantity,
        date: e.consumptionDay ? fromDbDate(e.consumptionDay.localDate) : null,
        reason: e.reason,
        createdAt: e.createdAt.toISOString(),
      })),
      days: days.map((d) => toDayDto(d, now, deliveries)),
      changeRequests: requests.map(toAdminCr),
    };
  }

  /** The day's menu evaluated for its customer (what staff may choose for them). */
  async dayOptions(dayId: string) {
    const day = await this.prisma.consumptionDay.findUnique({ where: { id: dayId } });
    if (!day) throw notFound();
    return this.calendar.dayOptions(day.userId, dayId);
  }

  /** Staff choice for one slot, before production; the safety rules still apply in full. */
  async staffSelect(
    selectionId: string,
    menuOptionId: string,
    reason: string,
    actorId: string,
    req: Request,
  ) {
    const selection = await this.prisma.mealSelection.findUnique({
      where: { id: selectionId },
      include: { consumptionDay: true },
    });
    if (!selection) throw notFound();
    await this.prisma.$transaction((tx) =>
      this.applyStaffSelection(tx, selection.id, menuOptionId, reason, actorId, req),
    );
    return this.detail(selection.consumptionDay.subscriptionId);
  }

  private applyStaffSelection = async (
    tx: TDb,
    selectionId: string,
    menuOptionId: string,
    reason: string,
    actorId: string,
    req: Request,
  ) => {
    const selection = await tx.mealSelection.findUniqueOrThrow({
      where: { id: selectionId },
      include: { consumptionDay: true },
    });
    const day = selection.consumptionDay;
    await this.schedule.lockSubscription(tx, day.subscriptionId);
    if (day.status !== 'SCHEDULED' && day.status !== 'LOCKED') {
      throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Dan nije aktivan.');
    }
    const plan = await this.schedule.loadPlan(tx, day.subscriptionId);
    const date = fromDbDate(day.localDate);
    const context = await this.menus.customerContext(
      plan.userId,
      plan.programId,
      await this.schedule.modeMinHolding(tx, plan.deliveryZoneId, plan.deliveryMode),
    );
    const view = await this.menus.publishedMenu(plan.kitchenId, date, date, context, tx);
    const candidate = ScheduleService.candidates(view, date, selection.mealSlotId).candidates.find(
      (c) => c.optionId === menuOptionId,
    );
    if (!candidate) {
      throw new AppException(
        'NO_APPROVED_RECIPE',
        HttpStatus.UNPROCESSABLE_ENTITY,
        'Obrok nije u meniju tog dana.',
      );
    }
    const refusal = selectionRefusal(candidate, selection.portionTier);
    if (refusal)
      throw new AppException(refusal.code, HttpStatus.UNPROCESSABLE_ENTITY, refusal.message);
    await this.schedule.writeSlot(tx, {
      consumptionDayId: day.id,
      mealSlotId: selection.mealSlotId,
      quantity: selection.quantity,
      portionTier: selection.portionTier,
      status: 'SELECTED',
      source: 'STAFF',
      menuOptionId,
      recipeVersionIds: candidate.recipeVersionIds,
      reason: null,
    });
    await this.audit.record(
      {
        action: 'meal_selection.staff_set',
        entityType: 'MealSelection',
        entityId: selection.id,
        actorUserId: actorId,
        before: { status: selection.status, menuOptionId: selection.menuOptionId },
        after: { menuOptionId },
        reason,
        request: req,
      },
      tx,
    );
  };

  /** Staff skip (also after the customer cutoff, before production); entitlement returns. */
  async staffSkip(dayId: string, reason: string, actorId: string, req: Request) {
    const day = await this.prisma.consumptionDay.findUnique({ where: { id: dayId } });
    if (!day) throw notFound();
    await this.prisma.$transaction((tx) => this.applyStaffSkip(tx, dayId, reason, actorId, req));
    return this.detail(day.subscriptionId);
  }

  private applyStaffSkip = async (
    tx: TDb,
    dayId: string,
    reason: string,
    actorId: string,
    req: Request,
  ) => {
    const day = await tx.consumptionDay.findUniqueOrThrow({ where: { id: dayId } });
    await this.schedule.lockSubscription(tx, day.subscriptionId);
    if (day.status !== 'SCHEDULED' && day.status !== 'LOCKED') {
      throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Dan nije aktivan.');
    }
    await this.calendar.skipDay(tx, dayId, `Pauza (tim): ${reason}`, actorId);
    await this.schedule.rebalance(tx, day.subscriptionId, new Date());
    await this.audit.record(
      {
        action: 'consumption_day.staff_skip',
        entityType: 'ConsumptionDay',
        entityId: dayId,
        actorUserId: actorId,
        before: { status: day.status },
        reason,
        request: req,
      },
      tx,
    );
  };

  async changeRequests(status?: string): Promise<AdminChangeRequestDto[]> {
    const rows = await this.prisma.changeRequest.findMany({
      where: status ? { status: status as 'PENDING_REVIEW' } : {},
      include: crInclude,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map(toAdminCr);
  }

  /**
   * Approving a skip or a meal change executes it (with every safety rule); other categories
   * are recorded decisions handled by operations. Safety reviews close only once the day has
   * no unsafe selection left.
   */
  async decide(
    id: string,
    decision: 'APPROVE' | 'REJECT',
    reason: string,
    actorId: string,
    req: Request,
  ) {
    const cr = await this.prisma.changeRequest.findUnique({ where: { id } });
    if (!cr) throw notFound();
    if (cr.status !== 'PENDING_REVIEW') {
      throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Zahtev je već rešen.');
    }
    await this.prisma.$transaction(async (tx) => {
      if (decision === 'APPROVE' && cr.consumptionDayId) {
        const payload = cr.payload as { menuOptionId?: string; slotCode?: string };
        if (cr.category === 'SKIP_DAY') {
          await this.applyStaffSkip(tx, cr.consumptionDayId, reason, actorId, req);
        } else if (cr.category === 'MEAL_SELECTION' && payload.menuOptionId) {
          const option = await tx.menuOption.findUnique({
            where: { id: payload.menuOptionId },
            include: { mealSlot: true },
          });
          // Any slot of the kind may serve it (ADR 041): the named one, else its own, else another.
          const rows = option
            ? await tx.mealSelection.findMany({
                where: {
                  consumptionDayId: cr.consumptionDayId,
                  mealSlot: { mealCategory: option.mealSlot.mealCategory },
                  component: 0,
                },
                include: { mealSlot: true },
                orderBy: { mealSlot: { sortOrder: 'asc' } },
              })
            : [];
          const selection =
            rows.find((r) => r.mealSlot.code === payload.slotCode) ??
            rows.find((r) => r.mealSlotId === option?.mealSlotId) ??
            rows[0];
          if (!selection) throw notFound();
          await this.applyStaffSelection(
            tx,
            selection.id,
            payload.menuOptionId,
            reason,
            actorId,
            req,
          );
        } else if (cr.category === 'SAFETY_REVIEW') {
          const day = await tx.consumptionDay.findUniqueOrThrow({
            where: { id: cr.consumptionDayId },
          });
          const unsafe = await tx.mealSelection.count({
            where: {
              consumptionDayId: cr.consumptionDayId,
              status: { in: ['SAFETY_REVIEW', 'ACTION_REQUIRED'] },
            },
          });
          if (unsafe > 0 && day.status !== 'SKIPPED') {
            throw new AppException(
              'CONFLICT',
              HttpStatus.CONFLICT,
              'Prvo izaberite bezbedan obrok za svaki označeni obrok ili pauzirajte dan.',
            );
          }
        }
      }
      const updated = await tx.changeRequest.updateMany({
        where: { id, status: 'PENDING_REVIEW' },
        data: {
          status: decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          decisionReason: reason,
          decidedById: actorId,
          decidedAt: new Date(),
        },
      });
      if (updated.count !== 1)
        throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Zahtev je već rešen.');
      await this.audit.record(
        {
          action: `change_request.${decision.toLowerCase()}`,
          entityType: 'ChangeRequest',
          entityId: id,
          actorUserId: actorId,
          after: { category: cr.category },
          reason,
          request: req,
        },
        tx,
      );
    });
    const row = await this.prisma.changeRequest.findUniqueOrThrow({
      where: { id },
      include: crInclude,
    });
    return toAdminCr(row);
  }

  // ── Kitchen schedule rules ───────────────────────────────────────────────────

  async kitchenSchedule(kitchenId: string): Promise<KitchenScheduleDto> {
    if (!(await this.prisma.kitchen.findUnique({ where: { id: kitchenId } }))) throw notFound();
    const [policies, closures] = [
      await this.prisma.cutoffPolicy.findMany({
        where: { kitchenId },
        orderBy: [{ operation: 'asc' }, { effectiveFrom: 'desc' }],
      }),
      await this.prisma.kitchenClosure.findMany({
        where: { kitchenId },
        orderBy: { localDate: 'asc' },
      }),
    ];
    const now = new Date();
    const current = new Set<string>();
    for (const p of policies) {
      const key = `${p.operation}|${p.deliveryMode ?? '*'}`;
      if (p.effectiveFrom <= now && ![...current].some((c) => c.startsWith(`${key}|`))) {
        current.add(`${key}|${p.id}`);
      }
    }
    return {
      policies: policies.map((p) => ({
        id: p.id,
        operation: p.operation,
        deliveryMode: p.deliveryMode,
        leadDays: p.leadDays,
        localMinute: p.localMinute,
        effectiveFrom: p.effectiveFrom.toISOString(),
        isCurrent: current.has(`${p.operation}|${p.deliveryMode ?? '*'}|${p.id}`),
      })),
      closures: closures.map((c) => ({
        id: c.id,
        date: fromDbDate(c.localDate),
        reason: c.reason,
      })),
    };
  }

  /** New policies apply to days scheduled from now on; existing days keep their snapshot. */
  async addPolicy(kitchenId: string, dto: CreateCutoffPolicyDto, actorId: string, req: Request) {
    const effectiveFrom = dto.effectiveFrom ? new Date(dto.effectiveFrom) : new Date();
    if (Number.isNaN(effectiveFrom.getTime()) || effectiveFrom.getTime() < Date.now() - 60_000) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        effectiveFrom: ['Pravilo važi od sada ili kasnije.'],
      });
    }
    const row = await this.prisma.cutoffPolicy.create({
      data: {
        kitchenId,
        operation: dto.operation,
        deliveryMode: dto.deliveryMode ?? null,
        leadDays: dto.leadDays,
        localMinute: dto.localMinute,
        effectiveFrom,
        createdById: actorId,
      },
    });
    await this.audit.record({
      action: 'cutoff_policy.create',
      entityType: 'Kitchen',
      entityId: kitchenId,
      actorUserId: actorId,
      after: { ...dto, id: row.id },
      request: req,
    });
    return this.kitchenSchedule(kitchenId);
  }

  async addClosure(kitchenId: string, dto: CreateClosureDto, actorId: string, req: Request) {
    if (!isLocalDate(dto.date)) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        date: ['Neispravan datum.'],
      });
    }
    await this.prisma.kitchenClosure.upsert({
      where: { kitchenId_localDate: { kitchenId, localDate: toDbDate(dto.date) } },
      create: {
        kitchenId,
        localDate: toDbDate(dto.date),
        reason: dto.reason,
        createdById: actorId,
      },
      update: { reason: dto.reason },
    });
    await this.audit.record({
      action: 'kitchen_closure.set',
      entityType: 'Kitchen',
      entityId: kitchenId,
      actorUserId: actorId,
      after: dto,
      request: req,
    });
    return this.kitchenSchedule(kitchenId);
  }

  async removeClosure(closureId: string, actorId: string, req: Request) {
    const row = await this.prisma.kitchenClosure.findUnique({ where: { id: closureId } });
    if (!row) throw notFound();
    await this.prisma.kitchenClosure.delete({ where: { id: closureId } });
    await this.audit.record({
      action: 'kitchen_closure.remove',
      entityType: 'Kitchen',
      entityId: row.kitchenId,
      actorUserId: actorId,
      before: { date: fromDbDate(row.localDate), reason: row.reason },
      request: req,
    });
    return this.kitchenSchedule(row.kitchenId);
  }
}
