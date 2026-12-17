import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { paymentFailedEmail } from '@fitpack/emails';
import { Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { dec } from '../catalog/calc/decimal.js';
import { EmailOutboxService } from '../email/email-outbox.service.js';
import { FiscalService } from '../fiscal/fiscal.service.js';
import { ActivationService } from '../subscriptions/activation.service.js';
import {
  type IPaymentProvider,
  PAYMENT_PROVIDER,
  type TProviderEvent,
  WebhookVerificationError,
} from './providers/payment-provider.js';
import { NotificationCenterService } from '../push/notification-center.service.js';

/**
 * Provider callbacks (spec §13.2): signature verified over the raw body, (provider, eventId)
 * processed at most once, amount + currency + order number checked against the intent, and
 * the paid order activated exactly once. A browser redirect never changes payment state.
 */
@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly activation: ActivationService,
    private readonly outbox: EmailOutboxService,
    private readonly center: NotificationCenterService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: IPaymentProvider,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
    private readonly fiscal: FiscalService,
  ) {}

  async handle(
    providerName: string,
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer | undefined,
  ): Promise<{ received: boolean; result: string }> {
    if (providerName !== this.provider.name || !rawBody) {
      throw new AppException('WEBHOOK_INVALID', HttpStatus.BAD_REQUEST);
    }
    let event: TProviderEvent;
    try {
      event = this.provider.parseWebhook(headers, rawBody);
    } catch (error) {
      if (error instanceof WebhookVerificationError || error instanceof SyntaxError) {
        this.logger.warn(`Rejected ${providerName} webhook: ${error.message}`);
        throw new AppException('WEBHOOK_INVALID', HttpStatus.BAD_REQUEST);
      }
      throw error;
    }
    return this.process(providerName, event);
  }

  private async process(provider: string, event: TProviderEvent) {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      // Record first; the unique (provider, eventId) makes retries no-ops.
      await tx.paymentEvent.createMany({
        data: [
          {
            provider,
            providerEventId: event.eventId,
            type: event.type,
            payload: { ...event } as Prisma.InputJsonValue,
          },
        ],
        skipDuplicates: true,
      });
      const [stored] = await tx.$queryRaw<
        { id: string; processedAt: Date | null; result: string | null }[]
      >`
        SELECT "id", "processedAt", "result" FROM "payment_event"
        WHERE "provider" = ${provider} AND "providerEventId" = ${event.eventId} FOR UPDATE`;
      if (stored!.processedAt) return { received: true, result: `DUPLICATE:${stored!.result}` };

      const finish = async (result: string, paymentIntentId: string | null = null) => {
        await tx.paymentEvent.update({
          where: { id: stored!.id },
          data: { processedAt: now, result, paymentIntentId },
        });
        return { received: true, result };
      };

      const intent = await tx.paymentIntent.findUnique({
        where: {
          provider_providerReference: { provider, providerReference: event.providerReference },
        },
        include: { order: { include: { user: true } } },
      });
      if (!intent) {
        // One hosted payment for several household orders (ADR 019).
        const group = await tx.paymentGroup.findUnique({
          where: {
            provider_providerReference: { provider, providerReference: event.providerReference },
          },
          include: { intents: { include: { order: { include: { user: true } } } } },
        });
        if (!group) return finish('UNKNOWN_INTENT');
        await tx.$queryRaw`SELECT "id" FROM "payment_group" WHERE "id" = ${group.id}::uuid FOR UPDATE`;
        const firstIntent = group.intents[0]?.id ?? null;
        if (
          !dec(event.amount).eq(dec(group.amount)) ||
          event.currency !== group.currency ||
          event.orderNumber !== group.number
        ) {
          this.logger.error(`Payment event ${event.eventId} does not match group ${group.id}`);
          for (const i of group.intents) {
            await tx.orderEvent.create({
              data: {
                orderId: i.orderId,
                type: 'PAYMENT_EVENT_MISMATCH',
                data: { eventId: event.eventId, groupId: group.id },
              },
            });
          }
          return finish('REJECTED_MISMATCH', firstIntent);
        }
        if (event.type === 'payment.failed') {
          if (group.status === 'PAID') return finish('IGNORED_ALREADY_PAID', firstIntent);
          await tx.paymentGroup.update({ where: { id: group.id }, data: { status: 'FAILED' } });
          for (const i of group.intents) await this.markFailed(tx, i, i.order, event);
          return finish('PAYMENT_FAILED', firstIntent);
        }
        if (group.status === 'PAID') return finish('ALREADY_PAID', firstIntent);
        await tx.paymentGroup.update({
          where: { id: group.id },
          data: { status: 'PAID', paidAt: now },
        });
        for (const i of group.intents) {
          if (i.status === 'PAID') continue;
          await this.markPaid(
            tx,
            i,
            i.order,
            now,
            `${provider} ${event.providerReference} (${group.number})`,
          );
        }
        return finish('PAID', firstIntent);
      }
      await tx.$queryRaw`SELECT "id" FROM "payment_intent" WHERE "id" = ${intent.id}::uuid FOR UPDATE`;
      const order = intent.order;
      if (
        !dec(event.amount).eq(dec(intent.amount)) ||
        event.currency !== intent.currency ||
        event.orderNumber !== order.number
      ) {
        this.logger.error(`Payment event ${event.eventId} does not match intent ${intent.id}`);
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            type: 'PAYMENT_EVENT_MISMATCH',
            data: { eventId: event.eventId },
          },
        });
        return finish('REJECTED_MISMATCH', intent.id);
      }

      if (event.type === 'payment.failed') {
        if (intent.status === 'PAID') return finish('IGNORED_ALREADY_PAID', intent.id);
        await this.markFailed(tx, intent, order, event);
        return finish('PAYMENT_FAILED', intent.id);
      }

      if (intent.status === 'PAID') return finish('ALREADY_PAID', intent.id);
      await this.markPaid(tx, intent, order, now, `${provider} ${event.providerReference}`);
      return finish('PAID', intent.id);
    });
  }

  private async markFailed(
    tx: Prisma.TransactionClient,
    intent: { id: string; status: string },
    order: { id: string; status: string; userId: string; number: string; user: { email: string } },
    event: TProviderEvent,
  ) {
    if (intent.status === 'PAID') return;
    await tx.paymentIntent.update({
      where: { id: intent.id },
      data: { status: 'FAILED', failureReason: event.failureReason?.slice(0, 300) ?? null },
    });
    if (order.status === 'PENDING_PAYMENT') {
      await tx.order.update({
        where: { id: order.id },
        data: { paymentStatus: 'FAILED', version: { increment: 1 } },
      });
    }
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: 'PAYMENT_FAILED',
        data: { reason: event.failureReason ?? null },
      },
    });
    await this.outbox.enqueue(tx, {
      userId: order.userId,
      template: 'payment_failed',
      to: order.user.email,
      email: paymentFailedEmail(await this.outbox.brand(), {
        orderNumber: order.number,
        link: `${this.config.webAppUrl}/checkout/return?order=${order.id}`,
      }),
    });
    await this.center.send(tx, {
      userId: order.userId,
      category: 'ORDERS',
      template: 'payment_failed',
      title: 'Plaćanje nije uspelo',
      body: `Porudžbina ${order.number} nije plaćena. Pokušajte ponovo ili izaberite drugi način plaćanja.`,
      href: '/dashboard',
    });
  }

  /** Confirms one order: intent PAID, ledger capture, advance receipt, activation. */
  private async markPaid(
    tx: Prisma.TransactionClient,
    intent: { id: string; amount: Prisma.Decimal },
    order: { id: string; status: string; confirmedAt: Date | null },
    now: Date,
    note: string,
  ) {
    await tx.paymentIntent.update({
      where: { id: intent.id },
      data: { status: 'PAID', paidAt: now },
    });
    const late = order.status !== 'PENDING_PAYMENT';
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: 'CONFIRMED',
        paymentStatus: 'PAID',
        confirmedAt: order.confirmedAt ?? now,
        version: { increment: 1 },
      },
    });
    await tx.financialLedgerEntry.create({
      data: {
        orderId: order.id,
        paymentIntentId: intent.id,
        type: 'CAPTURE',
        amount: intent.amount,
        note,
      },
    });
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: late ? 'LATE_PAYMENT_ACCEPTED' : 'PAYMENT_SUCCEEDED',
        data: { intentId: intent.id, previousStatus: order.status },
      },
    });
    if (late) {
      // Money arrived after expiry: honour it, restore the promotion if one was released.
      await tx.promotionRedemption.updateMany({
        where: { orderId: order.id },
        data: { releasedAt: null },
      });
    }
    // Prepayment for meals delivered later: advance receipt (scheme to be confirmed by the
    // accountant); the final receipt follows when the subscription is delivered (ADR 013).
    await this.fiscal.enqueue(tx, {
      orderId: order.id,
      type: 'ADVANCE_SALE',
      amount: dec(intent.amount),
      dedupeKey: `capture:${intent.id}`,
    });
    await this.activation.activate(tx, order.id, now);
  }
}
