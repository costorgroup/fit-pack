import { HttpStatus, Injectable } from '@nestjs/common';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import {
  addDays,
  fromDbDate,
  localDateOf,
  toDbDate,
  type TLocalDate,
} from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { MenuViewService, type TMenuView } from '../menus/menu-view.service.js';
import { groupDrops, type TDaysPerWeek, type TDeliveryMode } from '../pricing/calc/schedule.js';
import {
  anchorsFor,
  dayCutoffs,
  firstSchedulableDate,
  nextConsumptionDates,
  type TCutoffPolicy,
} from './calc/cutoff.js';
import { decideDefault, type TCandidate } from './calc/selection.js';
import { type TPortionTier } from '../catalog/calc/calorie-levels.js';

type TDb = Prisma.TransactionClient;

export type TSubscriptionSlot = { mealSlotId: string; quantity: number };

/** Minimal subscription shape the scheduler needs (also used before activation). */
export type TPlanShape = {
  id?: string;
  userId: string;
  kitchenId: string;
  deliveryZoneId: string;
  programId: string | null;
  portionTier: TPortionTier;
  deliveryMode: TDeliveryMode;
  daysPerWeek: number;
  windows: Record<string, string>;
  slots: TSubscriptionSlot[];
};

export type TDrop = { windowTemplateId: string; deliveryDate: TLocalDate; dates: TLocalDate[] };

/** Ready meal days need at least this much time before their selection cutoff. */
export const SCHEDULE_MARGIN_MS = 30 * 60 * 1000;

/** Days that hold an entitlement and a delivery (scheduled, locked, in production, packed). */
export const ACTIVE_DAY_STATUSES = ['SCHEDULED', 'LOCKED', 'IN_PRODUCTION', 'PACKED'] as const;

/**
 * Scheduling of consumption days (ADR 010): cutoff snapshots, the entitlement ledger
 * (RESERVE per scheduled day, RELEASE per skip), safe default meals and two-hour window
 * capacity. Mutating methods expect the caller's transaction and lock the subscription row.
 */
@Injectable()
export class ScheduleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly menus: MenuViewService,
  ) {}

  // ── Inputs ──────────────────────────────────────────────────────────────────

  policies = async (db: TDb, kitchenId: string): Promise<TCutoffPolicy[]> =>
    (await db.cutoffPolicy.findMany({ where: { kitchenId } })).map((p) => ({
      id: p.id,
      operation: p.operation,
      deliveryMode: p.deliveryMode,
      leadDays: p.leadDays,
      localMinute: p.localMinute,
      effectiveFrom: p.effectiveFrom,
    }));

  closures = async (db: TDb, kitchenId: string): Promise<Set<TLocalDate>> => {
    const today = localDateOf(new Date());
    const rows = await db.kitchenClosure.findMany({
      where: { kitchenId, localDate: { gte: toDbDate(addDays(today, -30)) } },
    });
    return new Set(rows.map((r) => fromDbDate(r.localDate)));
  };

  /** Minimum validated holding hours of the plan's delivery mode at its address. */
  modeMinHolding = async (db: TDb, deliveryZoneId: string, mode: TDeliveryMode) => {
    const zone = await db.deliveryZone.findUnique({ where: { id: deliveryZoneId } });
    if (!zone) return null;
    const setting = await db.deliveryModeSetting.findUnique({
      where: { serviceAreaId_mode: { serviceAreaId: zone.serviceAreaId, mode } },
    });
    return setting?.minHoldingHours ?? null;
  };

  lockSubscription = (tx: TDb, subscriptionId: string) =>
    tx.$queryRaw`SELECT "id" FROM "subscription" WHERE "id" = ${subscriptionId}::uuid FOR UPDATE`;

  balance = async (db: TDb, subscriptionId: string): Promise<number> => {
    const agg = await db.entitlementEntry.aggregate({
      where: { subscriptionId },
      _sum: { quantity: true },
    });
    return agg._sum.quantity ?? 0;
  };

  // ── Dates and drops ─────────────────────────────────────────────────────────

  /** First `count` schedulable dates for a new plan starting at the quoted first date. */
  async planDates(
    db: TDb,
    plan: Pick<TPlanShape, 'kitchenId' | 'deliveryMode' | 'daysPerWeek'>,
    candidate: TLocalDate,
    count: number,
    now: Date,
  ): Promise<TLocalDate[]> {
    const [policies, closures] = [
      await this.policies(db, plan.kitchenId),
      await this.closures(db, plan.kitchenId),
    ];
    const first = firstSchedulableDate({
      candidate,
      daysPerWeek: plan.daysPerWeek as TDaysPerWeek,
      mode: plan.deliveryMode,
      policies,
      closures,
      now,
      marginMs: SCHEDULE_MARGIN_MS,
    });
    return nextConsumptionDates({
      from: first,
      count,
      daysPerWeek: plan.daysPerWeek as TDaysPerWeek,
      closures,
    });
  }

  /** Physical drops (window × delivery date) for the scheduled consumption dates. */
  async drops(
    db: TDb,
    plan: Pick<TPlanShape, 'deliveryMode' | 'windows'>,
    dates: readonly TLocalDate[],
  ): Promise<TDrop[]> {
    const windows = await db.deliveryWindowTemplate.findMany({
      where: { id: { in: Object.values(plan.windows) } },
      include: { deliveryPeriod: true },
    });
    const ordered = Object.entries(plan.windows)
      .map(([periodId, windowId]) =>
        windows.find((w) => w.id === windowId && w.deliveryPeriodId === periodId),
      )
      .filter((w): w is NonNullable<typeof w> => !!w)
      .sort((a, b) => a.deliveryPeriod.sortOrder - b.deliveryPeriod.sortOrder);
    if (ordered.length === 0) return [];
    const sorted = [...dates].sort();
    return groupDrops(sorted, plan.deliveryMode, ordered.length).map((drop) => {
      const window = ordered[drop.periodIndex] ?? ordered[0]!;
      return {
        windowTemplateId: window.id,
        deliveryDate: addDays(drop.consumptionDates[0]!, window.dayOffset),
        dates: drop.consumptionDates,
      };
    });
  }

  /**
   * Makes the order's window reservations match `drops`. With `enforceCapacity` a full
   * window raises SLOT_FULL; otherwise over-capacity drops are returned for an alert.
   */
  async syncReservations(
    tx: TDb,
    input: {
      orderId: string;
      subscriptionId: string | null;
      drops: readonly TDrop[];
      status: 'HELD' | 'CONFIRMED';
      expiresAt: Date | null;
      enforceCapacity: boolean;
      now: Date;
    },
  ): Promise<TDrop[]> {
    const key = (w: string, d: string) => `${w}|${d}`;
    const wanted = new Map(input.drops.map((d) => [key(d.windowTemplateId, d.deliveryDate), d]));
    const existing = await tx.windowReservation.findMany({ where: { orderId: input.orderId } });
    const stale = existing.filter(
      (r) => !wanted.has(key(r.windowTemplateId, fromDbDate(r.deliveryDate))),
    );
    if (stale.length) {
      await tx.windowReservation.deleteMany({ where: { id: { in: stale.map((r) => r.id) } } });
    }
    const have = new Set(existing.map((r) => key(r.windowTemplateId, fromDbDate(r.deliveryDate))));
    const over: TDrop[] = [];
    for (const drop of wanted.values()) {
      if (!have.has(key(drop.windowTemplateId, drop.deliveryDate))) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`window:${drop.windowTemplateId}:${drop.deliveryDate}`}))`;
        const window = await tx.deliveryWindowTemplate.findUniqueOrThrow({
          where: { id: drop.windowTemplateId },
        });
        const used = await tx.windowReservation.count({
          where: {
            windowTemplateId: drop.windowTemplateId,
            deliveryDate: toDbDate(drop.deliveryDate),
            OR: [{ status: 'CONFIRMED' }, { status: 'HELD', expiresAt: { gt: input.now } }],
          },
        });
        if (used >= window.maxStops) {
          if (input.enforceCapacity) {
            throw new AppException(
              'SLOT_FULL',
              HttpStatus.UNPROCESSABLE_ENTITY,
              `Termin je popunjen za ${drop.deliveryDate}. Izaberite drugi termin.`,
            );
          }
          over.push(drop);
        }
        await tx.windowReservation.create({
          data: {
            windowTemplateId: drop.windowTemplateId,
            deliveryDate: toDbDate(drop.deliveryDate),
            orderId: input.orderId,
            subscriptionId: input.subscriptionId,
            status: input.status,
            expiresAt: input.expiresAt,
          },
        });
      }
    }
    await tx.windowReservation.updateMany({
      where: { orderId: input.orderId },
      data: {
        status: input.status,
        expiresAt: input.expiresAt,
        ...(input.subscriptionId ? { subscriptionId: input.subscriptionId } : {}),
      },
    });
    return over;
  }

  // ── Days, entitlements and selections ───────────────────────────────────────

  /**
   * Creates (or revives cancelled) consumption days with cutoff snapshots and one RESERVE
   * entitlement entry each. Anchors account for two-day boxes over all active days.
   */
  async scheduleDays(
    tx: TDb,
    subscription: TPlanShape & { id: string },
    dates: readonly TLocalDate[],
    now: Date,
  ): Promise<string[]> {
    if (dates.length === 0) return [];
    const policies = await this.policies(tx, subscription.kitchenId);
    const closures = await this.closures(tx, subscription.kitchenId);
    const active = await tx.consumptionDay.findMany({
      where: { subscriptionId: subscription.id, status: { in: [...ACTIVE_DAY_STATUSES] } },
      select: { localDate: true },
    });
    const anchors = anchorsFor(
      [...active.map((d) => fromDbDate(d.localDate)), ...dates],
      subscription.deliveryMode,
    );
    const ids: string[] = [];
    for (const date of dates) {
      const cutoffs = dayCutoffs({
        date,
        anchor: anchors.get(date) ?? date,
        mode: subscription.deliveryMode,
        policies,
        closures,
        at: now,
      });
      const data = {
        status: 'SCHEDULED' as const,
        selectionCutoffAt: cutoffs.selectionCutoffAt,
        skipCutoffAt: cutoffs.skipCutoffAt,
        windowCutoffAt: cutoffs.windowCutoffAt,
        cutoffPolicyVersion: cutoffs.policyVersion,
        skippedAt: null,
        lockedAt: null,
      };
      const day = await tx.consumptionDay.upsert({
        where: {
          subscriptionId_localDate: { subscriptionId: subscription.id, localDate: toDbDate(date) },
        },
        create: {
          ...data,
          subscriptionId: subscription.id,
          userId: subscription.userId,
          kitchenId: subscription.kitchenId,
          localDate: toDbDate(date),
        },
        update: { ...data, version: { increment: 1 } },
      });
      await tx.entitlementEntry.create({
        data: {
          subscriptionId: subscription.id,
          type: 'RESERVE',
          quantity: -1,
          consumptionDayId: day.id,
          reason: 'Zakazan dan obroka',
        },
      });
      ids.push(day.id);
    }
    return ids;
  }

  /** Customer context for eligibility of one plan. */
  private context = async (db: TDb, plan: TPlanShape) =>
    this.menus.customerContext(
      plan.userId,
      plan.programId,
      await this.modeMinHolding(db, plan.deliveryZoneId, plan.deliveryMode),
    );

  /**
   * Menu candidates for one day and slot, from a customer-evaluated menu view. `selected`: option
   * chosen per slot that day, to recognise the dish of the other snack.
   */
  static candidates = (
    view: TMenuView,
    date: TLocalDate,
    slotId: string,
    selected: ReadonlyMap<string, string | null> = new Map(),
  ) => {
    const day = view.days.find((d) => d.date === date);
    const slot = day?.slots.find((s) => s.slotId === slotId);
    const dish = (o: { recipeVersionIds: string[] }) => o.recipeVersionIds.join('+');
    const taken = new Set(
      (day?.slots ?? [])
        .filter((s) => s.slotId !== slotId && s.category === slot?.category)
        .flatMap((s) => s.options.filter((o) => o.optionId === selected.get(s.slotId)).map(dish)),
    );
    return {
      published: !!day,
      candidates: (slot?.options ?? []).map(
        (o): TCandidate => ({
          optionId: o.optionId,
          recipeVersionIds: o.recipeVersionIds,
          inProgram: o.inProgram,
          own: o.slotId === slotId,
          taken: taken.has(dish(o)),
          defaultPriority: o.defaultPriority,
          portionTiers: o.portionTiers,
          priceSupplement: o.priceSupplement,
          status: o.eligibility?.status ?? 'NOT_ELIGIBLE',
        }),
      ),
    };
  };

  /**
   * Writes one meal slot of a day (ADR 025): row 0 carries the choice; a combined meal gets one
   * more row per extra recipe so production, packing and traceability stay per recipe. Rows
   * beyond the chosen recipes are removed. `expectedVersion` guards the customer's edit.
   */
  async writeSlot(
    tx: TDb,
    input: {
      consumptionDayId: string;
      mealSlotId: string;
      quantity: number;
      portionTier: TPortionTier;
      status: 'SELECTED' | 'PENDING_MENU' | 'ACTION_REQUIRED';
      source: 'DEFAULT' | 'CUSTOMER' | 'STAFF';
      menuOptionId: string | null;
      recipeVersionIds: readonly string[];
      reason: string | null;
      expectedVersion?: number;
    },
  ): Promise<void> {
    const rows = await tx.mealSelection.findMany({
      where: { consumptionDayId: input.consumptionDayId, mealSlotId: input.mealSlotId },
      orderBy: { component: 'asc' },
    });
    const ids = input.status === 'SELECTED' ? input.recipeVersionIds : [];
    const common = {
      quantity: input.quantity,
      portionTier: input.portionTier,
      status: input.status,
      source: input.source,
      menuOptionId: input.status === 'SELECTED' ? input.menuOptionId : null,
      reason: input.reason,
    };
    for (let component = 0; component < Math.max(1, ids.length); component += 1) {
      const row = rows.find((r) => r.component === component);
      const data = { ...common, recipeVersionId: ids[component] ?? null };
      if (row) {
        const updated = await tx.mealSelection.updateMany({
          where: {
            id: row.id,
            ...(component === 0 && input.expectedVersion !== undefined
              ? { version: input.expectedVersion }
              : {}),
          },
          data: { ...data, version: { increment: 1 } },
        });
        if (updated.count !== 1) throw new AppException('VERSION_CONFLICT', HttpStatus.CONFLICT);
      } else {
        await tx.mealSelection.create({
          data: {
            ...data,
            consumptionDayId: input.consumptionDayId,
            mealSlotId: input.mealSlotId,
            component,
          },
        });
      }
    }
    const extra = rows.filter((r) => r.component >= Math.max(1, ids.length));
    if (extra.length)
      await tx.mealSelection.deleteMany({ where: { id: { in: extra.map((r) => r.id) } } });
  }

  /**
   * Fills missing and PENDING_MENU selections with safe defaults; re-checks SELECTED meals and
   * flags any that became unsafe (never replaced automatically). With `final` (cutoff lock),
   * nothing stays PENDING_MENU.
   */
  async ensureSelections(
    tx: TDb,
    plan: TPlanShape,
    dayIds: readonly string[],
    options: { final?: boolean } = {},
  ): Promise<void> {
    if (dayIds.length === 0) return;
    const days = await tx.consumptionDay.findMany({
      where: { id: { in: [...dayIds] } },
      include: { selections: { where: { component: 0 } } },
      orderBy: { localDate: 'asc' },
    });
    const from = fromDbDate(days[0]!.localDate);
    const to = fromDbDate(days[days.length - 1]!.localDate);
    const view = await this.menus.publishedMenu(
      plan.kitchenId,
      from,
      to,
      await this.context(tx, plan),
      tx,
    );
    for (const day of days) {
      const date = fromDbDate(day.localDate);
      const locked = day.status !== 'SCHEDULED' || options.final;
      const selected = new Map(
        day.selections
          .filter((s) => s.status === 'SELECTED')
          .map((s) => [s.mealSlotId, s.menuOptionId]),
      );
      for (const slot of plan.slots) {
        const existing = day.selections.find((s) => s.mealSlotId === slot.mealSlotId);
        const { published, candidates } = ScheduleService.candidates(
          view,
          date,
          slot.mealSlotId,
          selected,
        );
        if (existing?.status === 'SELECTED') {
          const current = candidates.find((c) => c.optionId === existing.menuOptionId);
          const unsafe =
            !current ||
            current.status === 'NOT_ELIGIBLE' ||
            current.status === 'REQUIRES_MANUAL_REVIEW' ||
            current.status === 'MODE_INCOMPATIBLE';
          if (unsafe) {
            // Every recipe row of the meal is flagged together.
            await tx.mealSelection.updateMany({
              where: { consumptionDayId: day.id, mealSlotId: slot.mealSlotId },
              data: {
                status: locked ? 'SAFETY_REVIEW' : 'ACTION_REQUIRED',
                reason: locked
                  ? 'Obrok više ne odgovara profilu alergena posle zaključavanja — čeka proveru tima.'
                  : 'Obrok više ne odgovara vašem profilu — izaberite drugi.',
                version: { increment: 1 },
              },
            });
          }
          continue;
        }
        if (existing && existing.status !== 'PENDING_MENU') {
          continue; // ACTION_REQUIRED / SAFETY_REVIEW wait for a person
        }
        const decision = decideDefault({
          menuPublished: published,
          candidates,
          tier: plan.portionTier,
          strictProgram: view.strictProgram,
        });
        const base = {
          consumptionDayId: day.id,
          mealSlotId: slot.mealSlotId,
          quantity: slot.quantity,
          portionTier: plan.portionTier,
          source: 'DEFAULT' as const,
        };
        if (decision.status === 'SELECTED') {
          selected.set(slot.mealSlotId, decision.optionId);
          await this.writeSlot(tx, {
            ...base,
            status: 'SELECTED',
            menuOptionId: decision.optionId,
            recipeVersionIds: decision.recipeVersionIds,
            reason: null,
          });
        } else if (decision.status === 'PENDING_MENU' && !options.final) {
          await this.writeSlot(tx, {
            ...base,
            status: 'PENDING_MENU',
            menuOptionId: null,
            recipeVersionIds: [],
            reason: decision.reason,
          });
        } else {
          await this.writeSlot(tx, {
            ...base,
            status: 'ACTION_REQUIRED',
            menuOptionId: null,
            recipeVersionIds: [],
            reason:
              decision.status === 'PENDING_MENU'
                ? 'Meni nije objavljen do roka — kontaktiraćemo vas.'
                : decision.reason,
          });
        }
      }
    }
  }

  /**
   * Schedules new days at the end while entitlements are available (after a skip or for a
   * fresh plan) and re-syncs window reservations. Returns the newly scheduled dates.
   */
  async rebalance(tx: TDb, subscriptionId: string, now: Date): Promise<TLocalDate[]> {
    const sub = await this.loadPlan(tx, subscriptionId);
    const available = await this.balance(tx, subscriptionId);
    const added: TLocalDate[] = [];
    if (available > 0) {
      const closures = await this.closures(tx, sub.kitchenId);
      const rows = await tx.consumptionDay.findMany({
        where: { subscriptionId },
        select: { localDate: true, status: true },
      });
      const taken = new Set(
        rows.filter((r) => r.status !== 'CANCELLED').map((r) => fromDbDate(r.localDate)),
      );
      const last = [...taken].sort().pop() ?? localDateOf(now);
      // Days of the customer's other plans (a renewal right after this one, ADR 030) are taken
      // too: a skipped day moves to the first free date, never onto a day already served.
      const others = await tx.consumptionDay.findMany({
        where: {
          userId: sub.userId,
          subscriptionId: { not: subscriptionId },
          status: { in: [...ACTIVE_DAY_STATUSES] },
          localDate: { gt: toDbDate(last) },
        },
        select: { localDate: true },
      });
      for (const o of others) taken.add(fromDbDate(o.localDate));
      const from = await this.planDates(tx, sub, addDays(last, 1), 1, now);
      const dates = nextConsumptionDates({
        from: from[0]!,
        count: available,
        daysPerWeek: sub.daysPerWeek as TDaysPerWeek,
        closures,
        taken,
      });
      const ids = await this.scheduleDays(tx, sub, dates, now);
      await this.ensureSelections(tx, sub, ids);
      added.push(...dates);
    }
    await this.syncSubscriptionReservations(tx, subscriptionId, now);
    return added;
  }

  async syncSubscriptionReservations(tx: TDb, subscriptionId: string, now: Date) {
    const sub = await this.loadPlan(tx, subscriptionId);
    const days = await tx.consumptionDay.findMany({
      where: { subscriptionId, status: { in: [...ACTIVE_DAY_STATUSES] } },
      select: { localDate: true },
    });
    const drops = await this.drops(
      tx,
      sub,
      days.map((d) => fromDbDate(d.localDate)),
    );
    return this.syncReservations(tx, {
      orderId: sub.orderId,
      subscriptionId,
      drops,
      status: 'CONFIRMED',
      expiresAt: null,
      // Paid plans are never refused after the fact; overbooking is flagged for operations.
      enforceCapacity: false,
      now,
    });
  }

  loadPlan = async (db: TDb, subscriptionId: string) => {
    const s = await db.subscription.findUniqueOrThrow({ where: { id: subscriptionId } });
    return {
      id: s.id,
      orderId: s.orderId,
      userId: s.userId,
      kitchenId: s.kitchenId,
      deliveryZoneId: s.deliveryZoneId,
      programId: s.programId,
      portionTier: s.portionTier,
      deliveryMode: s.deliveryMode,
      daysPerWeek: s.daysPerWeek,
      windows: s.windows as Record<string, string>,
      slots: s.slots as TSubscriptionSlot[],
    };
  };
}
