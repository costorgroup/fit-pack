import {
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { Clock } from '../../common/time/clock.js';
import {
  addDays,
  fromDbDate,
  localDateOf,
  toDbDate,
  type TLocalDate,
} from '../../common/time/local-date.js';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { NotificationCenterService } from '../push/notification-center.service.js';
import { ScheduleService } from '../subscriptions/schedule.service.js';
import type {
  AdminCityChangeDto,
  CityChangeDto,
  CustomerCityDto,
  FutureDaysDto,
  MyCityDto,
} from './dto/customer-city.dto.js';

type TDb = Prisma.TransactionClient | PrismaService;
type TTiming = 'ASAP' | 'AFTER_PLAN';

const MEAL_DAYS = ['SCHEDULED', 'LOCKED', 'IN_PRODUCTION', 'PACKED'] as const;
const requestInclude = { fromCity: true, toCity: true } as const;
type TRequest = Prisma.CityChangeRequestGetPayload<{ include: typeof requestInclude }>;

const fail = (code: 'VALIDATION_FAILED' | 'CONFLICT', message: string, field?: string) =>
  new AppException(
    code,
    code === 'CONFLICT' ? HttpStatus.CONFLICT : HttpStatus.UNPROCESSABLE_ENTITY,
    field ? undefined : message,
    field ? { [field]: [message] } : undefined,
  );
const dateLabel = (d: TLocalDate) => d.split('-').reverse().join('.') + '.';

const toDto = (r: TRequest): CityChangeDto => ({
  id: r.id,
  fromCity: r.fromCity ? { id: r.fromCity.id, name: r.fromCity.name } : null,
  toCity: { id: r.toCity.id, name: r.toCity.name },
  timing: r.timing,
  status: r.status,
  byStaff: r.byStaff,
  note: r.note,
  decisionReason: r.decisionReason,
  applyOn: r.applyOn ? fromDbDate(r.applyOn) : null,
  cancelledDays: r.cancelledDays,
  createdAt: r.createdAt.toISOString(),
});

/**
 * The customer's city (ADR 034). It is chosen first and every address must be in it. Before
 * the first order the customer picks it freely; afterwards they send a request, and staff
 * approve it (or change the city themselves). With days of a plan still ahead, the move either
 * waits until the plan ends, or happens as soon as possible: days still open for changes are
 * cancelled (money back through the usual refund/credit), locked days are still delivered.
 */
@Injectable()
export class CustomerCityService implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;
  private readonly logger = new Logger('CustomerCity');

  constructor(
    private readonly prisma: PrismaService,
    private readonly schedule: ScheduleService,
    private readonly center: NotificationCenterService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  onModuleInit() {
    if (!this.config.jobsEnabled) return;
    this.timer = setInterval(
      () =>
        void this.applyDue().catch((e: unknown) =>
          this.logger.error('Scheduled city changes failed', e instanceof Error ? e.stack : e),
        ),
      15 * 60_000,
    );
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // ── Reading ──────────────────────────────────────────────────────────────────

  static async cityOf(db: TDb, userId: string) {
    const p = await db.customerProfile.findUnique({ where: { userId }, include: { city: true } });
    return p?.city ?? null;
  }

  /** Days with meals still ahead in the customer's active plans. */
  async futureDays(db: TDb, userId: string, now = this.clock.now()): Promise<FutureDaysDto> {
    const days = await db.consumptionDay.findMany({
      where: {
        userId,
        status: { in: [...MEAL_DAYS] },
        localDate: { gte: toDbDate(localDateOf(now)) },
        subscription: { status: 'ACTIVE' },
      },
      select: { localDate: true, status: true, selectionCutoffAt: true },
      orderBy: { localDate: 'asc' },
    });
    const isOpen = (d: (typeof days)[number]) =>
      d.status === 'SCHEDULED' && d.selectionCutoffAt > now;
    const locked = days.filter((d) => !isOpen(d));
    return {
      open: days.length - locked.length,
      locked: locked.length,
      lastDate: days.length ? fromDbDate(days.at(-1)!.localDate) : null,
      lastLockedDate: locked.length ? fromDbDate(locked.at(-1)!.localDate) : null,
    };
  }

  private openRequest(db: TDb, userId: string) {
    return db.cityChangeRequest.findFirst({
      where: { userId, status: { in: ['PENDING', 'SCHEDULED'] } },
      include: requestInclude,
    });
  }

  private activeCities() {
    return this.prisma.city.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
  }

  async mine(userId: string): Promise<MyCityDto> {
    const [city, open, orders, cities] = await Promise.all([
      CustomerCityService.cityOf(this.prisma, userId),
      this.openRequest(this.prisma, userId),
      this.prisma.order.count({
        where: { userId, status: { in: ['PENDING_PAYMENT', 'CONFIRMED'] } },
      }),
      this.activeCities(),
    ]);
    return {
      city: city ? { id: city.id, name: city.name } : null,
      canChooseFreely: orders === 0 && !open,
      openRequest: open ? toDto(open) : null,
      cities,
    };
  }

  // ── Customer ────────────────────────────────────────────────────────────────

  private async activeCity(cityId: string) {
    const city = await this.prisma.city.findUnique({ where: { id: cityId } });
    if (!city?.isActive)
      throw fail('VALIDATION_FAILED', 'U tom gradu još ne dostavljamo.', 'cityId');
    return city;
  }

  /** Before the first order: the customer picks the city (first onboarding question). */
  async choose(userId: string, cityId: string): Promise<MyCityDto> {
    await this.activeCity(cityId);
    const me = await this.mine(userId);
    if (!me.canChooseFreely && me.city?.id !== cityId) {
      throw fail(
        'CONFLICT',
        'Grad posle prve porudžbine menjate zahtevom (Profil › Grad dostave).',
      );
    }
    await this.prisma.customerProfile.upsert({
      where: { userId },
      create: { userId, cityId },
      update: { cityId },
    });
    // Addresses in another city stop being the default; the onboarding asks for one here.
    await this.prisma.customerAddress.updateMany({
      where: { userId, isDefault: true, cityId: { not: cityId } },
      data: { isDefault: false },
    });
    return this.mine(userId);
  }

  async request(
    userId: string,
    toCityId: string,
    timing: TTiming,
    note: string | undefined,
  ): Promise<MyCityDto> {
    await this.activeCity(toCityId);
    const city = await CustomerCityService.cityOf(this.prisma, userId);
    if (city?.id === toCityId) throw fail('VALIDATION_FAILED', 'To je već vaš grad.', 'toCityId');
    if (await this.openRequest(this.prisma, userId)) {
      throw fail('CONFLICT', 'Već imate otvoren zahtev za promenu grada.');
    }
    await this.prisma.cityChangeRequest.create({
      data: {
        userId,
        fromCityId: city?.id ?? null,
        toCityId,
        timing,
        note: note?.trim() || null,
      },
    });
    return this.mine(userId);
  }

  async withdraw(userId: string, id: string): Promise<MyCityDto> {
    const r = await this.prisma.cityChangeRequest.updateMany({
      where: { id, userId, status: 'PENDING' },
      data: { status: 'CANCELLED' },
    });
    if (r.count === 0) throw fail('CONFLICT', 'Zahtev više nije moguće povući.');
    return this.mine(userId);
  }

  // ── Staff ───────────────────────────────────────────────────────────────────

  async listForStaff(status: 'OPEN' | 'ALL' = 'OPEN'): Promise<AdminCityChangeDto[]> {
    const rows = await this.prisma.cityChangeRequest.findMany({
      where: status === 'OPEN' ? { status: { in: ['PENDING', 'SCHEDULED'] } } : {},
      include: { ...requestInclude, user: { include: { customerProfile: true } } },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 200,
    });
    return Promise.all(
      rows.map(async (r) => ({
        ...toDto(r),
        userId: r.userId,
        customerName: r.user.customerProfile?.displayName ?? r.user.email,
        customerEmail: r.user.email,
        futureDays: await this.futureDays(this.prisma, r.userId),
      })),
    );
  }

  async forStaff(userId: string): Promise<CustomerCityDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const [city, open, futureDays] = await Promise.all([
      CustomerCityService.cityOf(this.prisma, userId),
      this.openRequest(this.prisma, userId),
      this.futureDays(this.prisma, userId),
    ]);
    return {
      city: city ? { id: city.id, name: city.name } : null,
      futureDays,
      openRequest: open ? toDto(open) : null,
    };
  }

  /** Staff move a customer (or a household member) to another city. */
  async changeByStaff(
    staffId: string,
    userId: string,
    toCityId: string,
    timing: TTiming,
    reason: string,
    req: Request,
  ): Promise<CustomerCityDto> {
    await this.activeCity(toCityId);
    const city = await CustomerCityService.cityOf(this.prisma, userId);
    if (city?.id === toCityId)
      throw fail('VALIDATION_FAILED', 'Kupac je već u tom gradu.', 'toCityId');
    await this.prisma.$transaction(async (tx) => {
      // A staff change replaces whatever the customer had asked for.
      await tx.cityChangeRequest.updateMany({
        where: { userId, status: { in: ['PENDING', 'SCHEDULED'] } },
        data: {
          status: 'CANCELLED',
          decisionReason: 'Zamenjeno promenom koju je uneo zaposleni.',
        },
      });
      const r = await tx.cityChangeRequest.create({
        data: {
          userId,
          fromCityId: city?.id ?? null,
          toCityId,
          timing,
          byStaff: true,
          decisionReason: reason.trim(),
          decidedById: staffId,
          decidedAt: this.clock.now(),
        },
        include: requestInclude,
      });
      await this.carryOut(tx, r, timing, staffId);
      await this.audit.record(
        {
          action: 'customer.city_change',
          entityType: 'User',
          entityId: userId,
          actorUserId: staffId,
          before: { cityId: city?.id ?? null },
          after: { toCityId, timing, reason },
          request: req,
        },
        tx,
      );
    });
    return this.forStaff(userId);
  }

  async approve(
    staffId: string,
    id: string,
    timing: TTiming | undefined,
    reason: string | undefined,
    req: Request,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const r = await tx.cityChangeRequest.findUnique({ where: { id }, include: requestInclude });
      if (!r || r.status !== 'PENDING') throw fail('CONFLICT', 'Zahtev je već rešen.');
      const t = timing ?? r.timing;
      await tx.cityChangeRequest.update({
        where: { id },
        data: {
          timing: t,
          decidedById: staffId,
          decidedAt: this.clock.now(),
          decisionReason: reason?.trim() || null,
        },
      });
      await this.carryOut(tx, { ...r, timing: t }, t, staffId);
      await this.audit.record(
        {
          action: 'customer.city_change_approved',
          entityType: 'CityChangeRequest',
          entityId: id,
          actorUserId: staffId,
          after: { timing: t },
          request: req,
        },
        tx,
      );
    });
    return this.listForStaff();
  }

  async reject(staffId: string, id: string, reason: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const r = await tx.cityChangeRequest.findUnique({ where: { id }, include: requestInclude });
      if (!r || r.status !== 'PENDING') throw fail('CONFLICT', 'Zahtev je već rešen.');
      await tx.cityChangeRequest.update({
        where: { id },
        data: {
          status: 'REJECTED',
          decisionReason: reason.trim(),
          decidedById: staffId,
          decidedAt: this.clock.now(),
        },
      });
      await this.center.send(tx, {
        userId: r.userId,
        category: 'ACCOUNT',
        template: 'city_change_rejected',
        title: `Promena grada (${r.toCity.name}) nije odobrena`,
        body: reason.trim(),
        href: '/profile/account',
      });
      await this.audit.record(
        {
          action: 'customer.city_change_rejected',
          entityType: 'CityChangeRequest',
          entityId: id,
          actorUserId: staffId,
          after: { reason },
          request: req,
        },
        tx,
      );
    });
    return this.listForStaff();
  }

  // ── Carrying out ────────────────────────────────────────────────────────────

  /**
   * ASAP: cancel the plan's days still open for changes (their entitlements are released and
   * set aside for a refund or credit, never rescheduled), then move once the locked days are
   * delivered. AFTER_PLAN: move the day after the last day with meals. Nothing ahead: move now.
   */
  private async carryOut(
    tx: Prisma.TransactionClient,
    r: TRequest,
    timing: TTiming,
    staffId: string,
  ) {
    const now = this.clock.now();
    let cancelled = 0;
    if (timing === 'ASAP') cancelled = await this.cancelOpenDays(tx, r.userId, staffId, now);
    const days = await this.futureDays(tx, r.userId, now);
    const last = timing === 'ASAP' ? days.lastLockedDate : days.lastDate;
    if (!last) {
      await this.applyNow(tx, r, cancelled);
      return;
    }
    const applyOn = addDays(last, 1);
    await tx.cityChangeRequest.update({
      where: { id: r.id },
      data: { status: 'SCHEDULED', applyOn: toDbDate(applyOn), cancelledDays: cancelled },
    });
    await this.center.send(tx, {
      userId: r.userId,
      category: 'ACCOUNT',
      template: 'city_change_scheduled',
      title: `Od ${dateLabel(applyOn)} dostavljamo u gradu ${r.toCity.name}`,
      body: cancelled
        ? `Do tada stižu već pripremljeni obroci. Otkazano je ${cancelled} dana paketa; za njih vam vraćamo novac ili dajemo kredit.`
        : 'Do tada se paket dostavlja kao i do sada. Posle toga dodajte adresu u novom gradu.',
      href: '/profile/account',
    });
  }

  private async cancelOpenDays(
    tx: Prisma.TransactionClient,
    userId: string,
    staffId: string,
    now: Date,
  ) {
    const open = await tx.consumptionDay.findMany({
      where: {
        userId,
        status: 'SCHEDULED',
        selectionCutoffAt: { gt: now },
        localDate: { gte: toDbDate(localDateOf(now)) },
        subscription: { status: 'ACTIVE' },
      },
    });
    for (const day of open) {
      await tx.consumptionDay.update({
        where: { id: day.id },
        data: { status: 'CANCELLED', version: { increment: 1 } },
      });
      // Released, then set aside: the day is refunded or credited, not moved to the end.
      await tx.entitlementEntry.createMany({
        data: [
          {
            subscriptionId: day.subscriptionId,
            type: 'RELEASE',
            quantity: 1,
            consumptionDayId: day.id,
            reason: 'Promena grada',
            actorUserId: staffId,
          },
          {
            subscriptionId: day.subscriptionId,
            type: 'ADJUST',
            quantity: -1,
            consumptionDayId: day.id,
            reason: 'Promena grada: dan za povraćaj ili kredit',
            actorUserId: staffId,
          },
        ],
      });
    }
    for (const subscriptionId of new Set(open.map((d) => d.subscriptionId))) {
      await this.schedule.syncSubscriptionReservations(tx, subscriptionId, now);
    }
    return open.length;
  }

  private async applyNow(tx: Prisma.TransactionClient, r: TRequest, cancelled: number) {
    await tx.customerProfile.upsert({
      where: { userId: r.userId },
      create: { userId: r.userId, cityId: r.toCityId },
      update: { cityId: r.toCityId },
    });
    await tx.customerAddress.updateMany({
      where: { userId: r.userId, isDefault: true, cityId: { not: r.toCityId } },
      data: { isDefault: false },
    });
    await tx.cityChangeRequest.update({
      where: { id: r.id },
      data: { status: 'APPLIED', appliedAt: this.clock.now(), cancelledDays: cancelled },
    });
    await this.center.send(tx, {
      userId: r.userId,
      category: 'ACCOUNT',
      template: 'city_changed',
      title: `Vaš grad dostave je sada ${r.toCity.name}`,
      body: `Dodajte adresu u gradu ${r.toCity.name} i izaberite paket.${cancelled ? ` Otkazano je ${cancelled} dana prethodnog paketa; za njih vam vraćamo novac ili dajemo kredit.` : ''}`,
      href: '/onboarding',
    });
  }

  /** Scheduled moves whose day has come (job every 15 minutes; also callable in tests). */
  async applyDue(now = this.clock.now()): Promise<number> {
    const due = await this.prisma.cityChangeRequest.findMany({
      where: { status: 'SCHEDULED', applyOn: { lte: toDbDate(localDateOf(now)) } },
      include: requestInclude,
      take: 200,
    });
    let applied = 0;
    for (const r of due) {
      await this.prisma.$transaction(async (tx) => {
        const days = await this.futureDays(tx, r.userId, now);
        // A skipped day moved to the end pushes the move back.
        if (days.lastDate) {
          await tx.cityChangeRequest.update({
            where: { id: r.id },
            data: { applyOn: toDbDate(addDays(days.lastDate, 1)) },
          });
          return;
        }
        await this.applyNow(tx, r, r.cancelledDays);
        applied += 1;
      });
    }
    return applied;
  }
}
