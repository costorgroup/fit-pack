import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { fromDbDate } from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { CreateQuoteDto, QuoteDto } from '../pricing/dto/pricing.dto.js';
import { QuotesService } from '../pricing/quotes.service.js';
import { ActivationService } from '../subscriptions/activation.service.js';
import { ScheduleService } from '../subscriptions/schedule.service.js';
import type {
  CheckoutDto,
  CreateCheckoutDto,
  CreateGroupCheckoutDto,
  GroupCheckoutDto,
  OrderDto,
  PaymentMethodOptionDto,
} from './dto/payments.dto.js';
import { orderInclude, toOrderDto } from './order-view.js';
import { PaymentMethodsService } from './payment-methods.service.js';
import { type IPaymentProvider, PAYMENT_PROVIDER } from './providers/payment-provider.js';

/** Version of the terms of sale customers accept (update with legal review). */
export const SALES_TERMS_VERSION = '2026-11-sales-draft';
/** Unpaid online orders (and their held capacity) expire after this long. */
export const PAYMENT_WINDOW_MS = 30 * 60 * 1000;

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);

/**
 * Checkout (spec §13, §19 Workflow A/H). The order freezes the quote's amounts; online
 * payments go through the provider and activate only on a verified webhook; cash on delivery
 * activates on the customer's explicit acceptance. Retries with the same Idempotency-Key
 * return the same order.
 */
@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly quotes: QuotesService,
    private readonly methods: PaymentMethodsService,
    private readonly schedule: ScheduleService,
    private readonly activation: ActivationService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: IPaymentProvider,
  ) {}

  private quoteForPayment = async (userId: string, quoteId: string) => {
    const quote = await this.prisma.quote.findFirst({
      where: { id: quoteId, userId },
      include: { priceBook: true },
    });
    if (!quote) throw notFound();
    return { ...quote, cityId: quote.priceBook.cityId };
  };

  async paymentOptions(userId: string, quoteId: string): Promise<PaymentMethodOptionDto[]> {
    return this.methods.options(await this.quoteForPayment(userId, quoteId));
  }

  private orderDto = async (id: string): Promise<OrderDto> =>
    toOrderDto(await this.prisma.order.findUniqueOrThrow({ where: { id }, include: orderInclude }));

  private redirectFor = async (orderId: string) => {
    const intent = await this.prisma.paymentIntent.findFirst({
      where: { orderId, status: { in: ['CREATED', 'PENDING', 'AUTHORIZED'] } },
      orderBy: { createdAt: 'desc' },
    });
    return intent?.redirectUrl
      ? {
          intentId: intent.id,
          status: intent.status,
          redirectUrl: intent.redirectUrl,
          providerLabel: this.provider.label,
        }
      : null;
  };

  async checkout(
    userId: string,
    emailVerified: boolean,
    dto: CreateCheckoutDto,
    idempotencyKey: string | undefined,
  ): Promise<CheckoutDto> {
    const key = idempotencyKey?.trim();
    if (!key || key.length > 100) {
      throw new AppException('IDEMPOTENCY_KEY_REQUIRED', HttpStatus.BAD_REQUEST);
    }
    const { orderId, replay } = await this.placeOrder(userId, emailVerified, dto, key);
    if (!replay && dto.paymentMethod !== 'COD') await this.openSession(orderId);
    return { order: await this.orderDto(orderId), payment: await this.redirectFor(orderId) };
  }

  /**
   * Validates the quote and creates the order (COD: confirmed and activated; online: with a
   * CREATED intent and held capacity). No provider session is opened here.
   */
  private async placeOrder(
    userId: string,
    emailVerified: boolean,
    dto: CreateCheckoutDto,
    key: string,
  ): Promise<{ orderId: string; replay: boolean }> {
    const replay = await this.prisma.order.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey: key } },
    });
    if (replay) {
      if (replay.quoteId !== dto.quoteId) {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Idempotency-Key je već iskorišćen za drugu ponudu.',
        );
      }
      return { orderId: replay.id, replay: true };
    }
    if (!emailVerified) throw new AppException('EMAIL_NOT_VERIFIED', HttpStatus.FORBIDDEN);

    const quote = await this.quoteForPayment(userId, dto.quoteId);
    if (await this.prisma.order.findUnique({ where: { quoteId: quote.id } })) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Za ovu ponudu već postoji porudžbina.',
      );
    }
    const validation = await this.quotes.validate(userId, emailVerified, quote.id);
    if (!validation.valid) {
      const expired = validation.reasons.some((r) => r.code === 'QUOTE_EXPIRED');
      throw new AppException(
        expired ? 'QUOTE_EXPIRED' : 'CONFLICT',
        HttpStatus.CONFLICT,
        validation.reasons.map((r) => r.message).join(' '),
      );
    }
    await this.methods.assertEligible(dto.paymentMethod, quote);
    const cod = dto.paymentMethod === 'COD';
    if (cod && dto.acceptCashOnDelivery !== true) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        acceptCashOnDelivery: ['Potvrdite plaćanje gotovinom pri dostavi.'],
      });
    }
    const { view, input } = quote.breakdown as unknown as { view: QuoteDto; input: CreateQuoteDto };
    const now = new Date();
    const expiresAt = cod ? null : new Date(now.getTime() + PAYMENT_WINDOW_MS);

    const orderId = await this.prisma
      .$transaction(async (tx) => {
        const address = await tx.customerAddress.findFirstOrThrow({
          where: { id: quote.addressId, userId },
        });
        const order = await tx.order.create({
          data: {
            userId,
            quoteId: quote.id,
            idempotencyKey: key,
            status: cod ? 'CONFIRMED' : 'PENDING_PAYMENT',
            paymentStatus: cod ? 'COD_PENDING' : 'UNPAID',
            paymentMethod: dto.paymentMethod,
            packageAmount: quote.packageAmount,
            deliverySurcharge: quote.deliverySurcharge,
            discountAmount: quote.discountAmount,
            totalAmount: quote.totalAmount,
            netAmount: quote.netAmount,
            vatAmount: quote.vatAmount,
            vatRatePercent: quote.vatRatePercent,
            addressSnapshot: {
              street: address.street,
              houseNumber: address.houseNumber,
              postalCode: address.postalCode,
              entrance: address.entrance,
              floor: address.floor,
              apartment: address.apartment,
              intercom: address.intercom,
              deliveryNotes: address.deliveryNotes,
              lat: address.lat.toString(),
              lng: address.lng.toString(),
            },
            termsVersion: SALES_TERMS_VERSION,
            termsAcceptedAt: now,
            codAcceptedAt: cod ? now : null,
            promotionId: quote.promotionId,
            expiresAt,
            confirmedAt: cod ? now : null,
            lines: {
              create: view.lines.map((l, i) => ({
                sortOrder: i,
                code: l.code,
                label: l.label,
                amount: l.amount,
                vatRatePercent: quote.vatRatePercent,
              })),
            },
          },
        });
        if (quote.promotionId && quote.discountAmount.gt(0)) {
          await tx.promotionRedemption.create({
            data: {
              promotionId: quote.promotionId,
              userId,
              orderId: order.id,
              discountAmount: quote.discountAmount,
            },
          });
        }
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            type: 'ORDER_CREATED',
            actorUserId: userId,
            data: {
              quoteId: quote.id,
              paymentMethod: dto.paymentMethod,
              total: quote.totalAmount.toFixed(2),
            },
          },
        });
        // Hold the plan's two-hour windows (capacity) for the payment window; refuse if full.
        const plan = {
          kitchenId: quote.kitchenId,
          deliveryMode: quote.deliveryMode,
          daysPerWeek: quote.daysPerWeek,
          windows: input.windows,
        };
        const dates = await this.schedule.planDates(
          tx,
          plan,
          fromDbDate(quote.firstConsumptionDate),
          quote.consumptionDays,
          now,
        );
        await this.schedule.syncReservations(tx, {
          orderId: order.id,
          subscriptionId: null,
          drops: await this.schedule.drops(tx, plan, dates),
          status: cod ? 'CONFIRMED' : 'HELD',
          expiresAt,
          enforceCapacity: true,
          now,
        });
        if (cod) {
          await tx.orderEvent.create({
            data: { orderId: order.id, type: 'COD_ACCEPTED', actorUserId: userId },
          });
          await this.activation.activate(tx, order.id, now);
        } else {
          await tx.paymentIntent.create({
            data: {
              orderId: order.id,
              provider: this.provider.name,
              method: dto.paymentMethod,
              amount: quote.totalAmount,
              status: 'CREATED',
              expiresAt: expiresAt!,
            },
          });
        }
        return order.id;
      })
      .catch((error: unknown) => {
        // A concurrent checkout of the same quote or key lost the race on a unique index.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new AppException(
            'CONFLICT',
            HttpStatus.CONFLICT,
            'Porudžbina za ovu ponudu je već u obradi.',
          );
        }
        throw error;
      });
    return { orderId, replay: false };
  }

  /**
   * "Pay for everyone" (ADR 019): one order per household member's quote and, for online
   * methods, a single hosted payment for the total. Each order keeps its own intent, so
   * confirmation, ledger, fiscal receipts and refunds stay per order.
   */
  async groupCheckout(
    ownerId: string,
    emailVerified: boolean,
    dto: CreateGroupCheckoutDto,
    idempotencyKey: string | undefined,
  ): Promise<GroupCheckoutDto> {
    const key = idempotencyKey?.trim();
    if (!key || key.length > 80) {
      throw new AppException('IDEMPOTENCY_KEY_REQUIRED', HttpStatus.BAD_REQUEST);
    }
    const existing = await this.prisma.paymentGroup.findUnique({
      where: { userId_idempotencyKey: { userId: ownerId, idempotencyKey: key } },
    });
    if (existing) return this.groupStatus(ownerId, existing.id);

    const members = new Set(
      (
        await this.prisma.user.findMany({
          where: { managedById: ownerId, status: 'ACTIVE' },
          select: { id: true },
        })
      ).map((m) => m.id),
    );
    const people = dto.items.map((item) => item.personId ?? ownerId);
    if (people.some((id) => id !== ownerId && !members.has(id))) throw notFound();
    if (new Set(people).size !== people.length) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        items: ['Svaka osoba može biti navedena samo jednom.'],
      });
    }
    // Validate every quote before creating anything.
    for (const [i, item] of dto.items.entries()) {
      const quote = await this.quoteForPayment(people[i]!, item.quoteId);
      const validation = await this.quotes.validate(people[i]!, emailVerified, quote.id);
      if (!validation.valid) {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          validation.reasons.map((r) => r.message).join(' '),
        );
      }
      await this.methods.assertEligible(dto.paymentMethod, quote);
    }
    const orderIds: string[] = [];
    for (const [i, item] of dto.items.entries()) {
      const placed = await this.placeOrder(
        people[i]!,
        emailVerified,
        {
          quoteId: item.quoteId,
          paymentMethod: dto.paymentMethod,
          acceptTerms: dto.acceptTerms,
          acceptCashOnDelivery: dto.acceptCashOnDelivery,
        },
        `${key}:${i}`,
      );
      orderIds.push(placed.orderId);
    }
    const orders = await Promise.all(orderIds.map((id) => this.orderDto(id)));
    if (dto.paymentMethod === 'COD') return { orders, payment: null };

    const intents = await this.prisma.paymentIntent.findMany({
      where: { orderId: { in: orderIds }, status: 'CREATED', groupId: null },
      include: { order: true },
    });
    const amount = intents.reduce((sum, i) => sum.plus(i.amount), new Prisma.Decimal(0));
    const expiresAt = new Date(Math.min(...intents.map((i) => i.expiresAt.getTime())));
    const group = await this.prisma.$transaction(async (tx) => {
      const created = await tx.paymentGroup.create({
        data: {
          number: `FPG-${randomUUID().slice(0, 6).toUpperCase()}`,
          userId: ownerId,
          idempotencyKey: key,
          provider: this.provider.name,
          method: dto.paymentMethod,
          amount,
          status: 'CREATED',
          expiresAt,
        },
      });
      await tx.paymentIntent.updateMany({
        where: { id: { in: intents.map((i) => i.id) } },
        data: { groupId: created.id },
      });
      return created;
    });
    const session = await this.provider.createSession({
      intentId: group.id,
      group: true,
      orderNumber: group.number,
      amount: amount.toFixed(2),
      currency: 'RSD',
      method: dto.paymentMethod as 'CARD' | 'IPS',
    });
    await this.prisma.$transaction(async (tx) => {
      await tx.paymentGroup.update({
        where: { id: group.id },
        data: {
          status: 'PENDING',
          providerReference: session.providerReference,
          redirectUrl: session.redirectUrl,
        },
      });
      await tx.paymentIntent.updateMany({
        where: { groupId: group.id },
        data: { status: 'PENDING', redirectUrl: session.redirectUrl },
      });
      await tx.order.updateMany({
        where: { id: { in: orderIds }, status: 'PENDING_PAYMENT' },
        data: { paymentStatus: 'PENDING' },
      });
      await tx.orderEvent.createMany({
        data: orderIds.map((orderId) => ({
          orderId,
          type: 'PAYMENT_STARTED',
          data: { groupId: group.id, provider: this.provider.name },
        })),
      });
    });
    return this.groupStatus(ownerId, group.id);
  }

  async groupStatus(ownerId: string, groupId: string): Promise<GroupCheckoutDto> {
    const group = await this.prisma.paymentGroup.findFirst({
      where: { id: groupId, userId: ownerId },
      include: { intents: { select: { orderId: true } } },
    });
    if (!group) throw notFound();
    const orderIds = [...new Set(group.intents.map((i) => i.orderId))];
    return {
      orders: await Promise.all(orderIds.map((id) => this.orderDto(id))),
      payment: {
        groupId: group.id,
        number: group.number,
        amount: group.amount.toFixed(2),
        status: group.status,
        redirectUrl: group.status === 'PAID' ? null : group.redirectUrl,
        providerLabel: this.provider.label,
      },
    };
  }

  /** Asks the provider for a hosted payment session (outside any transaction). */
  private openSession = async (orderId: string) => {
    const intent = await this.prisma.paymentIntent.findFirstOrThrow({
      where: { orderId, status: 'CREATED' },
      include: { order: true },
    });
    const session = await this.provider.createSession({
      intentId: intent.id,
      orderNumber: intent.order.number,
      amount: intent.amount.toFixed(2),
      currency: 'RSD',
      method: intent.method as 'CARD' | 'IPS',
    });
    await this.prisma.paymentIntent.update({
      where: { id: intent.id },
      data: {
        status: 'PENDING',
        providerReference: session.providerReference,
        redirectUrl: session.redirectUrl,
      },
    });
    await this.prisma.order.updateMany({
      where: { id: orderId, status: 'PENDING_PAYMENT' },
      data: { paymentStatus: 'PENDING' },
    });
    await this.prisma.orderEvent.create({
      data: {
        orderId,
        type: 'PAYMENT_STARTED',
        data: { intentId: intent.id, provider: this.provider.name },
      },
    });
  };

  /** A new attempt after a failed or abandoned payment, while the order is still payable. */
  async retry(userId: string, orderId: string): Promise<CheckoutDto> {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, userId } });
    if (!order) throw notFound();
    if (order.status !== 'PENDING_PAYMENT' || !order.expiresAt || order.expiresAt <= new Date()) {
      throw new AppException('ORDER_NOT_PAYABLE', HttpStatus.CONFLICT);
    }
    const open = await this.redirectFor(orderId);
    if (!open) {
      await this.prisma.paymentIntent.create({
        data: {
          orderId,
          provider: this.provider.name,
          method: order.paymentMethod,
          amount: order.totalAmount,
          status: 'CREATED',
          expiresAt: order.expiresAt,
        },
      });
      await this.openSession(orderId);
    }
    return { order: await this.orderDto(orderId), payment: await this.redirectFor(orderId) };
  }

  async status(userId: string, orderId: string): Promise<CheckoutDto> {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, userId } });
    if (!order) throw notFound();
    return { order: await this.orderDto(orderId), payment: await this.redirectFor(orderId) };
  }

  async myOrders(userId: string): Promise<OrderDto[]> {
    const rows = await this.prisma.order.findMany({
      where: { userId },
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map(toOrderDto);
  }
}
