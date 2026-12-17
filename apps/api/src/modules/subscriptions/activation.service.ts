import { Inject, Injectable } from '@nestjs/common';
import { orderConfirmedEmail } from '@fitpack/emails';
import { type Prisma } from '../../generated/prisma/client.js';
import { fromDbDate, toDbDate } from '../../common/time/local-date.js';
import { EmailOutboxService } from '../email/email-outbox.service.js';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { ScheduleService, type TSubscriptionSlot } from './schedule.service.js';
import { NotificationCenterService } from '../push/notification-center.service.js';

type TDb = Prisma.TransactionClient;

/**
 * Turns a confirmed order into an active subscription exactly once (spec §19 Workflow A):
 * PURCHASE entitlement, consumption days with cutoff snapshots, safe default meals and
 * confirmed window capacity. `order.subscription` (unique orderId) is the idempotency guard.
 */
@Injectable()
export class ActivationService {
  constructor(
    private readonly schedule: ScheduleService,
    private readonly outbox: EmailOutboxService,
    private readonly center: NotificationCenterService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  async activate(tx: TDb, orderId: string, now: Date): Promise<string> {
    // Serialise concurrent activations of the same order (webhook retries, COD + replay).
    await tx.$queryRaw`SELECT "id" FROM "order" WHERE "id" = ${orderId}::uuid FOR UPDATE`;
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        subscription: true,
        user: { include: { customerProfile: true } },
        quote: {
          include: { packagePrice: { include: { packageTemplate: { include: { slots: true } } } } },
        },
      },
    });
    if (order.subscription) return order.subscription.id;
    const quote = order.quote;
    const pkg = quote.packagePrice.packageTemplate;
    const slots: TSubscriptionSlot[] = pkg.slots.map((s) => ({
      mealSlotId: s.mealSlotId,
      quantity: s.quantity,
    }));
    const plan = {
      userId: order.userId,
      kitchenId: quote.kitchenId,
      deliveryZoneId: quote.deliveryZoneId,
      programId: quote.programId,
      portionTier: quote.portionTier,
      deliveryMode: quote.deliveryMode,
      daysPerWeek: quote.daysPerWeek,
      windows: quote.windows as Record<string, string>,
      slots,
    };
    const dates = await this.schedule.planDates(
      tx,
      plan,
      fromDbDate(quote.firstConsumptionDate),
      quote.consumptionDays,
      now,
    );
    const subscription = await tx.subscription.create({
      data: {
        ...plan,
        orderId: order.id,
        packageTemplateId: pkg.id,
        addressId: quote.addressId,
        purchasedDays: quote.consumptionDays,
        startDate: toDbDate(dates[0]!),
        windows: plan.windows,
        slots,
        activatedAt: now,
      },
    });
    await tx.entitlementEntry.create({
      data: {
        subscriptionId: subscription.id,
        type: 'PURCHASE',
        quantity: quote.consumptionDays,
        reason: `Porudžbina ${order.number}`,
      },
    });
    const dayIds = await this.schedule.scheduleDays(
      tx,
      { ...plan, id: subscription.id },
      dates,
      now,
    );
    await this.schedule.ensureSelections(tx, plan, dayIds);
    const over = await this.schedule.syncSubscriptionReservations(tx, subscription.id, now);
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: 'SUBSCRIPTION_ACTIVATED',
        data: {
          subscriptionId: subscription.id,
          firstDate: dates[0],
          shiftedFrom:
            dates[0] !== fromDbDate(quote.firstConsumptionDate)
              ? fromDbDate(quote.firstConsumptionDate)
              : null,
          overCapacity: over.map((d) => `${d.deliveryDate}`),
        },
      },
    });
    await this.outbox.enqueue(tx, {
      userId: order.userId,
      template: 'order_confirmed',
      to: order.user.email,
      email: orderConfirmedEmail(await this.outbox.brand(), {
        displayName: order.user.customerProfile?.displayName ?? null,
        orderNumber: order.number,
        packageName: pkg.name,
        total: order.totalAmount.toFixed(2),
        firstDate: dates[0]!,
        cashOnDelivery: order.paymentMethod === 'COD',
        link: `${this.config.webAppUrl}/calendar`,
      }),
    });
    await this.center.send(tx, {
      userId: order.userId,
      category: 'ORDERS',
      template: 'order_confirmed',
      title: `Porudžbina ${order.number} je potvrđena`,
      body: `${pkg.name} · prvi dan sa obrocima ${dates[0]!.split('-').reverse().join('.')}.`,
      href: '/calendar',
    });
    return subscription.id;
  }
}
