import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import {
  deliveryFailedEmail,
  deliveryOnTheWayEmail,
  mealChoiceReminderEmail,
} from '@fitpack/emails';
import { type Prisma } from '../../generated/prisma/client.js';
import { Clock } from '../../common/time/clock.js';
import { fromDbDate, minuteLabel } from '../../common/time/local-date.js';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { customerLiveEta } from '../delivery/view.js';
import { EmailOutboxService } from '../email/email-outbox.service.js';
import { NotificationCenterService } from '../push/notification-center.service.js';

type TDb = Prisma.TransactionClient;

const PROBLEM_TEXT: Record<string, string> = {
  CUSTOMER_ABSENT: 'niko nije bio na adresi.',
  WRONG_ADDRESS: 'adresa nije pronađena.',
  DAMAGED: 'pakovanje je oštećeno.',
  TEMPERATURE: 'hrana nije bila na propisanoj temperaturi.',
  PAYMENT_REFUSED: 'pouzeće nije plaćeno.',
  MISSING_PACKAGE: 'kutija nije bila spremna.',
  EXPIRED: 'istekao je rok upotrebe.',
  OTHER: 'dostava nije završena.',
};

const dateLabel = (date: Date) =>
  date.toLocaleString('sr-Latn-RS', {
    timeZone: 'Europe/Belgrade',
    weekday: 'short',
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/**
 * Customer notifications (spec §18.2, ADR 013) that respect preferences: a reminder before a
 * meal-choice cutoff when a meal still needs a choice, and a notice when a delivery fails.
 * Each is sent once (NotificationLog dedupe key), by e-mail and to the phones that allowed
 * notifications (ADR 021). Transactional order/payment e-mails are not
 * optional and do not pass through here.
 */
@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private readonly logger = new Logger('Notifications');

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: EmailOutboxService,
    private readonly center: NotificationCenterService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  onModuleInit() {
    if (!this.config.jobsEnabled) return;
    this.timer = setInterval(() => void this.tick(), 5 * 60_000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.sendCutoffReminders();
    } catch (error) {
      this.logger.error('Reminder job failed', error instanceof Error ? error.stack : error);
    } finally {
      this.running = false;
    }
  }

  private wants = async (db: TDb, userId: string, key: 'cutoffReminders' | 'deliveryUpdates') => {
    const prefs = await db.notificationPreference.findUnique({ where: { userId } });
    return prefs ? prefs[key] : true;
  };

  /** Claims a dedupe key; false when this notification was already sent. */
  private claim = async (db: TDb, userId: string, kind: string, dedupeKey: string) => {
    const existing = await db.notificationLog.findUnique({ where: { dedupeKey } });
    if (existing) return false;
    await db.notificationLog.create({ data: { userId, kind, dedupeKey } });
    return true;
  };

  /** Days whose choice cutoff is within 24 h and that still have a meal needing a choice. */
  async sendCutoffReminders(): Promise<number> {
    const now = this.clock.now();
    const days = await this.prisma.consumptionDay.findMany({
      where: {
        status: 'SCHEDULED',
        selectionCutoffAt: { gt: now, lte: new Date(now.getTime() + 24 * 3_600_000) },
        selections: { some: { status: 'ACTION_REQUIRED' } },
      },
      include: { user: true },
      take: 500,
    });
    let sent = 0;
    for (const day of days) {
      const done = await this.prisma.$transaction(async (tx) => {
        if (!(await this.wants(tx, day.userId, 'cutoffReminders'))) return false;
        if (!(await this.claim(tx, day.userId, 'MEAL_CHOICE_REMINDER', `cutoff:${day.id}`)))
          return false;
        const date = fromDbDate(day.localDate).split('-').reverse().join('.') + '.';
        const cutoff = dateLabel(day.selectionCutoffAt);
        await this.outbox.enqueue(tx, {
          userId: day.userId,
          template: 'meal_choice_reminder',
          to: day.user.email,
          email: mealChoiceReminderEmail(await this.outbox.brand(), {
            date,
            cutoff,
            link: `${this.config.webAppUrl}/calendar`,
          }),
        });
        await this.center.send(tx, {
          category: 'REMINDERS',
          userId: day.userId,
          template: 'meal_choice_reminder',
          title: 'Izaberite obrok',
          body: `Za ${date} još nije izabran obrok. Rok je ${cutoff}.`,
          href: '/calendar',
        });
        return true;
      });
      if (done) sent += 1;
    }
    return sent;
  }

  /** Called inside the driver's failure transaction. */
  async deliveryFailed(tx: TDb, shipmentId: string, exceptionId: string, type: string) {
    const s = await tx.deliveryBatch.findUniqueOrThrow({
      where: { id: shipmentId },
      include: { subscription: { include: { user: true } } },
    });
    const user = s.subscription.user;
    if (!(await this.wants(tx, user.id, 'deliveryUpdates'))) return;
    if (!(await this.claim(tx, user.id, 'DELIVERY_FAILED', `delivery-failed:${exceptionId}`)))
      return;
    const date = fromDbDate(s.dispatchDate).split('-').reverse().join('.') + '.';
    const window = `${minuteLabel(s.windowStartMinute)}–${minuteLabel(s.windowEndMinute)}`;
    const reason = PROBLEM_TEXT[type] ?? PROBLEM_TEXT.OTHER!;
    await this.outbox.enqueue(tx, {
      userId: user.id,
      template: 'delivery_failed',
      to: user.email,
      email: deliveryFailedEmail(await this.outbox.brand(), {
        date,
        window,
        reason,
        link: `${this.config.webAppUrl}/deliveries`,
      }),
    });
    await this.center.send(tx, {
      category: 'DELIVERY',
      userId: user.id,
      template: 'delivery_failed',
      title: 'Dostava nije uspela',
      body: `${date} (${window}): ${reason} Pogledajte šta dalje.`,
      href: '/deliveries',
    });
  }

  /**
   * "On the way" with the estimated arrival range, once per box, after the route starts and
   * its live estimate exists (ADR 015). Returns how many were queued.
   */
  async deliveryOnTheWay(routeId: string): Promise<number> {
    const route = await this.prisma.deliveryRoute.findUnique({
      where: { id: routeId },
      include: {
        stops: {
          include: {
            shipments: {
              where: { status: 'OUT_FOR_DELIVERY' },
              include: { subscription: { include: { user: true } } },
            },
          },
        },
      },
    });
    if (!route) return 0;
    let sent = 0;
    for (const stop of route.stops) {
      for (const s of stop.shipments) {
        const eta = customerLiveEta(route, stop, s.windowStartMinute);
        if (!eta) continue;
        const user = s.subscription.user;
        const done = await this.prisma.$transaction(async (tx) => {
          if (!(await this.wants(tx, user.id, 'deliveryUpdates'))) return false;
          if (!(await this.claim(tx, user.id, 'DELIVERY_ON_THE_WAY', `on-the-way:${s.id}`)))
            return false;
          const window = `${minuteLabel(s.windowStartMinute)}–${minuteLabel(s.windowEndMinute)}`;
          await this.outbox.enqueue(tx, {
            userId: user.id,
            template: 'delivery_on_the_way',
            to: user.email,
            email: deliveryOnTheWayEmail(await this.outbox.brand(), {
              date: fromDbDate(s.dispatchDate).split('-').reverse().join('.') + '.',
              range: eta.label,
              window,
              link: `${this.config.webAppUrl}/deliveries`,
            }),
          });
          await this.center.send(tx, {
            category: 'DELIVERY',
            userId: user.id,
            template: 'delivery_on_the_way',
            title: 'Dostava je na putu',
            body: `Stiže oko ${eta.label} (termin ${window}).`,
            href: '/deliveries',
          });
          return true;
        });
        if (done) sent += 1;
      }
    }
    return sent;
  }
}
