import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { ScheduleService } from './schedule.service.js';

const INTERVAL_MS = 60_000;
const BATCH = 50;

/**
 * In-process scheduled work (ADR 010; BullMQ arrives with Redis in production). Every job is
 * idempotent and safe after downtime: it acts on rows whose time has come and whose status
 * still allows the change, inside a transaction, with SKIP LOCKED for parallel instances.
 */
@Injectable()
export class JobsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: ScheduleService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.jobsEnabled) return;
    this.timer = setInterval(() => void this.tick(), INTERVAL_MS);
    void this.tick();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  async tick(now = new Date()): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.expireOrders(now);
      await this.lockDueDays(now);
      await this.fillPendingMenus();
    } catch (error) {
      this.logger.error('Scheduled job failed', error instanceof Error ? error.stack : error);
    } finally {
      this.running = false;
    }
  }

  /** Locks days whose meal-selection cutoff passed; finalises selections (never guesses). */
  async lockDueDays(now = new Date()): Promise<number> {
    let total = 0;
    for (;;) {
      const locked = await this.prisma.$transaction(async (tx) => {
        const due = await tx.$queryRaw<{ id: string; subscriptionId: string }[]>`
          SELECT "id", "subscriptionId" FROM "consumption_day"
          WHERE "status" = 'SCHEDULED' AND "selectionCutoffAt" <= ${now}
          ORDER BY "selectionCutoffAt" LIMIT ${BATCH} FOR UPDATE SKIP LOCKED`;
        const bySub = new Map<string, string[]>();
        for (const d of due)
          bySub.set(d.subscriptionId, [...(bySub.get(d.subscriptionId) ?? []), d.id]);
        for (const [subscriptionId, ids] of bySub) {
          const plan = await this.schedule.loadPlan(tx, subscriptionId);
          await this.schedule.ensureSelections(tx, plan, ids, { final: true });
          await tx.consumptionDay.updateMany({
            where: { id: { in: ids }, status: 'SCHEDULED' },
            data: { status: 'LOCKED', lockedAt: now, version: { increment: 1 } },
          });
        }
        return due.length;
      });
      total += locked;
      if (locked < BATCH) return total;
    }
  }

  /** Gives safe defaults to selections that waited for a menu that is now published. */
  async fillPendingMenus(): Promise<number> {
    const pending = await this.prisma.$queryRaw<{ dayId: string; subscriptionId: string }[]>`
      SELECT DISTINCT s."consumptionDayId" AS "dayId", d."subscriptionId"
      FROM "meal_selection" s
      JOIN "consumption_day" d ON d."id" = s."consumptionDayId"
      JOIN "menu_cycle" c ON c."kitchenId" = d."kitchenId" AND c."status" = 'PUBLISHED'
        AND c."startDate" <= d."localDate" AND (c."endDate" IS NULL OR c."endDate" >= d."localDate")
      JOIN "menu_day" m ON m."menuCycleId" = c."id" AND m."isAvailable"
        AND m."dayIndex" = ((d."localDate" - c."startDate") % c."lengthDays") + 1
      WHERE s."status" = 'PENDING_MENU' AND d."status" = 'SCHEDULED'
      LIMIT 500`;
    const bySub = new Map<string, Set<string>>();
    for (const p of pending) {
      const set = bySub.get(p.subscriptionId) ?? new Set<string>();
      set.add(p.dayId);
      bySub.set(p.subscriptionId, set);
    }
    for (const [subscriptionId, ids] of bySub) {
      await this.prisma.$transaction(async (tx) => {
        await this.schedule.lockSubscription(tx, subscriptionId);
        const plan = await this.schedule.loadPlan(tx, subscriptionId);
        await this.schedule.ensureSelections(tx, plan, [...ids]);
      });
    }
    return pending.length;
  }

  /** Unpaid online orders expire; held capacity stops counting; promotions are released. */
  async expireOrders(now = new Date()): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const due = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "order" WHERE "status" = 'PENDING_PAYMENT' AND "expiresAt" <= ${now}
        ORDER BY "expiresAt" LIMIT ${BATCH} FOR UPDATE SKIP LOCKED`;
      for (const { id } of due) {
        await tx.order.update({
          where: { id },
          data: { status: 'EXPIRED', version: { increment: 1 } },
        });
        await tx.paymentIntent.updateMany({
          where: { orderId: id, status: { in: ['CREATED', 'PENDING', 'AUTHORIZED'] } },
          data: { status: 'EXPIRED' },
        });
        await tx.promotionRedemption.updateMany({
          where: { orderId: id, releasedAt: null },
          data: { releasedAt: now },
        });
        await tx.orderEvent.create({ data: { orderId: id, type: 'ORDER_EXPIRED' } });
      }
      return due.length;
    });
  }
}
