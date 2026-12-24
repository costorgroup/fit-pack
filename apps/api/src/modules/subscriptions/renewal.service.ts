import {
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { renewalReminderEmail } from '@fitpack/emails';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { Clock } from '../../common/time/clock.js';
import {
  addDays,
  fromDbDate,
  isoWeekday,
  localDateOf,
  localTimeToInstant,
  toDbDate,
  type TLocalDate,
} from '../../common/time/local-date.js';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { EmailOutboxService } from '../email/email-outbox.service.js';
import { priceForGroup } from '../pricing/calc/price-group.js';
import { mealDays } from '../pricing/calc/duration.js';
import { consumptionDates, type TDaysPerWeek } from '../pricing/calc/schedule.js';
import { effectivePriceBook } from '../pricing/price-books.service.js';
import { QuotesService } from '../pricing/quotes.service.js';
import { NotificationCenterService } from '../push/notification-center.service.js';
import type { RenewalBannerDto, RenewalDto } from './dto/renewal.dto.js';
import type { TCalorieTier } from '../catalog/calc/calorie-levels.js';

type TDb = Prisma.TransactionClient | PrismaService;

/** Days that still bring meals (not skipped or cancelled). */
const MEAL_DAYS = ['SCHEDULED', 'LOCKED', 'IN_PRODUCTION', 'PACKED'] as const;
/** First reminder this many days before the last day with meals. */
export const REMINDER_DAYS_BEFORE = 3;
/** Second reminder this long before the last moment to continue without a pause. */
export const LAST_CALL_HOURS = 12;
/**
 * Plans that ended this many days ago may still be renewed without a pause: a 5-day plan's
 * last day is Friday, its next day Monday (only weekends are skipped between meal days).
 */
const ENDED_LOOKBACK_DAYS = 2;

const WEEKDAYS = ['pon', 'uto', 'sre', 'čet', 'pet', 'sub', 'ned'];
const dayLabel = (date: TLocalDate) => {
  const [, m, d] = date.split('-');
  return `${WEEKDAYS[isoWeekday(date) - 1]} ${Number(d)}.${Number(m)}.`;
};
const instantLabel = (at: Date) =>
  at.toLocaleString('sr-Latn-RS', {
    timeZone: 'Europe/Belgrade',
    weekday: 'short',
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const rsd = (amount: string) =>
  `${Number(amount).toLocaleString('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} RSD`;

/**
 * Renewal of a plan (ADR 030): when it ends, until when to order so meals continue without a
 * pause, the plans on offer at today's prices (compared with what the customer paid), a
 * one-click renewal quote that starts right after the current plan, and reminders — 3 days
 * before the last day and again 12 hours before the last moment to order without a pause, by
 * e-mail and on the phone, once each and only while the plan is not renewed.
 */
@Injectable()
export class RenewalService implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private readonly logger = new Logger('Renewal');

  constructor(
    private readonly prisma: PrismaService,
    private readonly quotes: QuotesService,
    private readonly outbox: EmailOutboxService,
    private readonly center: NotificationCenterService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  onModuleInit() {
    if (!this.config.jobsEnabled) return;
    this.timer = setInterval(() => void this.tick(), 15 * 60_000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.sendReminders();
    } catch (error) {
      this.logger.error('Renewal reminders failed', error instanceof Error ? error.stack : error);
    } finally {
      this.running = false;
    }
  }

  private async load(userId: string, subscriptionId: string) {
    const sub = await this.prisma.subscription.findFirst({
      where: { id: subscriptionId, userId },
      include: {
        packageTemplate: true,
        order: {
          include: { quote: { include: { packagePrice: { include: { duration: true } } } } },
        },
      },
    });
    if (!sub) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    return sub;
  }

  /** Last day with meals of a subscription. */
  static async lastDate(db: TDb, subscriptionId: string): Promise<TLocalDate | null> {
    const last = await db.consumptionDay.findFirst({
      where: { subscriptionId, status: { in: [...MEAL_DAYS] } },
      orderBy: { localDate: 'desc' },
      select: { localDate: true },
    });
    return last ? fromDbDate(last.localDate) : null;
  }

  /** An order that renews this plan, or another plan of the customer that runs after it. */
  private async renewedBy(
    sub: { id: string; userId: string },
    lastDate: TLocalDate | null,
    now: Date,
  ) {
    const order = await this.prisma.order.findFirst({
      where: {
        status: { in: ['PENDING_PAYMENT', 'CONFIRMED'] },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }, { status: 'CONFIRMED' }],
        quote: { renewalOfSubscriptionId: sub.id },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (order) return { orderId: order.id, orderNumber: order.number, status: order.status };
    if (!lastDate) return null;
    const later = await this.prisma.subscription.findFirst({
      where: {
        userId: sub.userId,
        id: { not: sub.id },
        status: 'ACTIVE',
        days: { some: { status: { in: [...MEAL_DAYS] }, localDate: { gt: toDbDate(lastDate) } } },
      },
      include: { order: true },
    });
    return later
      ? { orderId: later.orderId, orderNumber: later.order.number, status: later.order.status }
      : null;
  }

  async status(
    userId: string,
    subscriptionId: string,
    now = this.clock.now(),
  ): Promise<RenewalDto> {
    const sub = await this.load(userId, subscriptionId);
    const lastDate = await RenewalService.lastDate(this.prisma, sub.id);
    const daysPerWeek = sub.daysPerWeek as TDaysPerWeek;
    const previous = sub.order.quote.packagePrice;
    const base = {
      subscriptionId: sub.id,
      packageName: sub.packageTemplate.name,
      trial: previous.duration.isTrial,
      lastDate,
      renewedBy: await this.renewedBy(sub, lastDate, now),
    };
    const refuse = (reason: string): RenewalDto => ({
      ...base,
      nextStartDate: null,
      orderBy: null,
      canRenew: false,
      reason,
      options: [],
    });
    if (sub.status === 'CANCELLED') return refuse('Paket je otkazan.');
    const move = await this.prisma.cityChangeRequest.findFirst({
      where: { userId: sub.userId, status: { in: ['PENDING', 'SCHEDULED'] } },
      include: { toCity: true },
    });
    if (move) {
      return refuse(
        `Prelazite u grad ${move.toCity.name}: novi paket izaberite posle promene grada.`,
      );
    }
    const address = await this.prisma.customerAddress.findFirst({
      where: { id: sub.addressId, deletedAt: null },
    });
    if (!address?.serviceAreaId) {
      return refuse(
        'Adresa iz paketa više ne postoji ili nije u zoni dostave. Izaberite novi paket.',
      );
    }
    // The next day with meals, also after the last one has passed: a 5-day plan that ends on
    // Friday continues on Monday, and the no-pause deadline may fall on the weekend in between.
    // A plan that ended long ago has a deadline in the past, which `orderBy` drops below.
    const next = lastDate ? consumptionDates(addDays(lastDate, 1), 1, daysPerWeek)[0]! : null;
    const mode = await this.prisma.deliveryModeSetting.findUnique({
      where: {
        serviceAreaId_mode: { serviceAreaId: address.serviceAreaId, mode: sub.deliveryMode },
      },
    });
    const deadline =
      next && mode
        ? new Date(localTimeToInstant(next).getTime() - mode.orderLeadHours * 3_600_000)
        : null;
    const orderBy = deadline && deadline > now ? deadline : null;
    const book = await effectivePriceBook(this.prisma, address.cityId, now);
    const program = sub.programId
      ? await this.prisma.dietProgram.findUnique({ where: { id: sub.programId } })
      : null;
    const rows = book
      ? await this.prisma.packagePrice.findMany({
          where: {
            priceBookId: book.id,
            packageTemplateId: sub.packageTemplateId,
            portionTier: sub.portionTier,
            deliveryMode: sub.deliveryMode,
            daysPerWeek: sub.daysPerWeek,
            duration: { isActive: true, isTrial: false },
          },
          include: { duration: true },
          orderBy: { duration: { sortOrder: 'asc' } },
        })
      : [];
    const cells = [...new Set(rows.map((r) => r.durationId))].flatMap(
      (id) =>
        priceForGroup(
          rows.filter((r) => r.durationId === id),
          program?.priceGroup ?? 'STANDARD',
        ) ?? [],
    );
    if (cells.length === 0 || !mode?.isEnabled) {
      return refuse('Ovaj paket se trenutno ne nudi za vašu adresu. Izaberite novi u Paketima.');
    }
    return {
      ...base,
      nextStartDate: orderBy ? next : null,
      orderBy: orderBy?.toISOString() ?? null,
      canRenew: base.renewedBy === null,
      reason: base.renewedBy
        ? `Paket je već obnovljen (porudžbina ${base.renewedBy.orderNumber}).`
        : null,
      options: cells.map((c) => ({
        durationId: c.durationId,
        label: c.duration.label,
        mealDays: mealDays(c.duration, sub.daysPerWeek),
        grossAmount: c.grossAmount.toFixed(2),
        previousAmount:
          c.durationId === previous.durationId ? previous.grossAmount.toFixed(2) : null,
        current: c.durationId === previous.durationId,
      })),
    };
  }

  /** One click: a quote for the same plan (chosen length) starting right after the current one. */
  async renew(userId: string, emailVerified: boolean, subscriptionId: string, durationId: string) {
    const status = await this.status(userId, subscriptionId);
    if (!status.canRenew) {
      throw new AppException('CONFLICT', HttpStatus.CONFLICT, status.reason ?? undefined);
    }
    if (!status.options.some((o) => o.durationId === durationId)) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        durationId: ['Izaberite paket od 7 ili 21 dan.'],
      });
    }
    const sub = await this.load(userId, subscriptionId);
    // Never overlap the current plan, even when the no-pause deadline has passed.
    const startOn =
      status.lastDate && status.lastDate >= localDateOf(this.clock.now())
        ? consumptionDates(addDays(status.lastDate, 1), 1, sub.daysPerWeek as TDaysPerWeek)[0]!
        : null;
    return this.quotes.create(
      userId,
      emailVerified,
      {
        addressId: sub.addressId,
        packageTemplateId: sub.packageTemplateId,
        durationId,
        // `status` offers a renewal only when the plan's size is still priced.
        portionTier: sub.portionTier as TCalorieTier,
        deliveryMode: sub.deliveryMode as 'DAILY',
        daysPerWeek: sub.daysPerWeek as 5 | 7,
        programId: sub.programId,
        windows: sub.windows as Record<string, string>,
        promoCode: null,
        ...(startOn ? { startOn } : {}),
      },
      { renewalOfSubscriptionId: sub.id },
    );
  }

  /**
   * Home banner: the customer's plan that ends within the reminder window (or a trial on its
   * day) and is not renewed yet.
   */
  async banner(userId: string, subscriptionId: string, now = this.clock.now()) {
    const lastDate = await RenewalService.lastDate(this.prisma, subscriptionId);
    const today = localDateOf(now);
    if (!lastDate || lastDate < today || lastDate > addDays(today, REMINDER_DAYS_BEFORE)) {
      return null;
    }
    const s = await this.status(userId, subscriptionId, now);
    if (!s.canRenew || (s.trial && lastDate !== today)) return null;
    const banner: RenewalBannerDto = {
      subscriptionId,
      trial: s.trial,
      lastDate: s.lastDate,
      orderBy: s.orderBy,
    };
    return banner;
  }

  private wants = async (db: TDb, userId: string) => {
    const prefs = await db.notificationPreference.findUnique({ where: { userId } });
    return prefs ? prefs.renewalReminders : true;
  };

  /** Claims a dedupe key; false when this notification was already sent. */
  private claim = async (db: TDb, userId: string, dedupeKey: string) => {
    if (await db.notificationLog.findUnique({ where: { dedupeKey } })) return false;
    await db.notificationLog.create({ data: { userId, kind: 'RENEWAL_REMINDER', dedupeKey } });
    return true;
  };

  /**
   * Plans whose last day with meals is within 3 days: the first reminder; within 12 h of the
   * last moment to order without a pause: the last call. A trial gets one message on its day
   * (after noon), when the customer has tasted it. Returns how many were queued.
   */
  async sendReminders(now = this.clock.now()): Promise<number> {
    const today = localDateOf(now);
    const horizon = addDays(today, REMINDER_DAYS_BEFORE);
    const subs = await this.prisma.subscription.findMany({
      where: {
        status: 'ACTIVE',
        user: { status: 'ACTIVE' },
        days: {
          some: {
            status: { in: [...MEAL_DAYS] },
            localDate: {
              gte: toDbDate(addDays(today, -ENDED_LOOKBACK_DAYS)),
              lte: toDbDate(horizon),
            },
          },
          none: { status: { in: [...MEAL_DAYS] }, localDate: { gt: toDbDate(horizon) } },
        },
      },
      include: { user: true },
      take: 500,
    });
    let sent = 0;
    for (const sub of subs) {
      const s = await this.status(sub.userId, sub.id, now);
      if (!s.canRenew || !s.lastDate) continue;
      const orderBy = s.orderBy ? new Date(s.orderBy) : null;
      // Already ended: only while continuing without a pause is still possible.
      if (s.lastDate < today && !orderBy) continue;
      const lastCall =
        !s.trial && !!orderBy && now.getTime() >= orderBy.getTime() - LAST_CALL_HOURS * 3_600_000;
      if (s.trial && (s.lastDate !== today || now < localTimeToInstant(today, 12 * 60))) continue;
      const done = await this.prisma.$transaction(async (tx) => {
        if (!(await this.wants(tx, sub.userId))) return false;
        const key = s.trial ? 'trial' : lastCall ? 'last' : 'first';
        if (!(await this.claim(tx, sub.userId, `renewal:${key}:${sub.id}`))) return false;
        // The last call replaces a first reminder that never went out.
        if (key === 'last') await this.claim(tx, sub.userId, `renewal:first:${sub.id}`);
        const own = s.options.find((o) => o.current);
        const priceChange =
          own?.previousAmount && own.previousAmount !== own.grossAmount
            ? `Cena vašeg paketa (${own.label}) je promenjena: bila je ${rsd(own.previousAmount)}, sada je ${rsd(own.grossAmount)}.`
            : null;
        const link = `${this.config.webAppUrl}/renew?subscription=${sub.id}`;
        const lastLabel = dayLabel(s.lastDate!);
        const orderByLabel = orderBy ? instantLabel(orderBy) : null;
        await this.outbox.enqueue(tx, {
          userId: sub.userId,
          template: 'renewal_reminder',
          to: sub.user.email,
          email: renewalReminderEmail(await this.outbox.brand(), {
            packageName: s.packageName,
            lastDate: lastLabel,
            orderBy: orderByLabel,
            prices: s.options.map((o) => `${o.label}: ${rsd(o.grossAmount)}`),
            priceChange,
            lastCall,
            trial: s.trial,
            link,
          }),
        });
        await this.center.send(tx, {
          category: 'REMINDERS',
          userId: sub.userId,
          template: 'renewal_reminder',
          title: s.trial
            ? 'Nastavite posle test dana'
            : lastCall
              ? 'Poslednji dan za obnovu bez pauze'
              : 'Paket se uskoro završava',
          body: s.trial
            ? 'Izaberite paket od 7 ili 21 dan.'
            : `Paket traje do ${lastLabel}.${orderByLabel ? ` Obnovite do ${orderByLabel} da obroci stižu bez pauze.` : ''}${priceChange ? ' Cena je promenjena.' : ''}`,
          href: `/renew?subscription=${sub.id}`,
        });
        return true;
      });
      if (done) sent += 1;
    }
    return sent;
  }
}
