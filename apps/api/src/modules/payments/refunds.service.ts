import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { dec, type TDec, ZERO } from '../catalog/calc/decimal.js';
import { FiscalService } from '../fiscal/fiscal.service.js';
import type { CreateRefundDto, CustomerCreditDto, RefundDto } from './dto/finance.dto.js';
import { type IPaymentProvider, PAYMENT_PROVIDER } from './providers/payment-provider.js';

type TDb = Prisma.TransactionClient;
const invalid = (field: string, message: string) =>
  new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
    [field]: [message],
  });

/** Money received for an order (captures and cash collected) and value already returned. */
export const orderMoney = async (db: TDb, orderId: string) => {
  const ledger = await db.financialLedgerEntry.findMany({ where: { orderId } });
  const sum = (types: string[]) =>
    ledger.filter((l) => types.includes(l.type)).reduce((acc, l) => acc.plus(dec(l.amount)), ZERO);
  const paid = sum(['CAPTURE', 'COD_COLLECTION']);
  const returned = sum(['REFUND', 'CREDIT']);
  return { paid, returned, refundable: paid.minus(returned) };
};

/**
 * Refunds and customer credit (spec §13.2, ADR 013): always linked to the order, limited to
 * what was actually received, reason required, recorded in the ledger and fiscalised (money
 * refunds). Provider refunds run in two phases so a slow provider never holds row locks.
 */
@Injectable()
export class RefundsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly fiscal: FiscalService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: IPaymentProvider,
  ) {}

  private toDto = (r: Prisma.RefundGetPayload<object>): RefundDto => ({
    id: r.id,
    method: r.method,
    amount: dec(r.amount).toFixed(2),
    status: r.status,
    reason: r.reason,
    providerReference: r.providerReference,
    failureReason: r.failureReason,
    createdAt: r.createdAt.toISOString(),
    completedAt: r.completedAt?.toISOString() ?? null,
  });

  async list(orderId: string): Promise<RefundDto[]> {
    const rows = await this.prisma.refund.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(this.toDto);
  }

  async create(
    orderId: string,
    dto: CreateRefundDto,
    actorId: string,
    req: Request,
  ): Promise<RefundDto> {
    const amount = dec(dto.amount);
    if (amount.lte(0)) throw invalid('amount', 'Iznos mora biti veći od nule.');
    const pending = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "order" WHERE "id" = ${orderId}::uuid FOR UPDATE`;
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          paymentIntents: {
            where: { status: 'PAID' },
            orderBy: { paidAt: 'desc' },
            include: { group: { select: { providerReference: true } } },
          },
        },
      });
      if (!order) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
      const open = await tx.refund.count({ where: { orderId, status: 'PENDING' } });
      if (open > 0)
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Prethodni povraćaj je još u obradi.',
        );
      const money = await orderMoney(tx, orderId);
      if (money.paid.lte(0)) throw invalid('amount', 'Za ovu porudžbinu nije primljen novac.');
      if (amount.gt(money.refundable)) {
        throw invalid(
          'amount',
          `Najviše ${money.refundable.toFixed(2)} RSD (primljeno ${money.paid.toFixed(2)}, vraćeno ${money.returned.toFixed(2)}).`,
        );
      }
      const paid = order.paymentIntents[0];
      // A household group payment is refunded against the group's provider payment (ADR 019).
      const intent = paid
        ? { ...paid, providerReference: paid.providerReference ?? paid.group?.providerReference }
        : undefined;
      if (
        dto.method === 'ORIGINAL_PAYMENT' &&
        (!intent?.providerReference || order.paymentMethod === 'COD')
      ) {
        throw invalid('method', 'Povraćaj na karticu/IPS je moguć samo za onlajn plaćanje.');
      }
      if (dto.method === 'CASH' && order.paymentMethod !== 'COD') {
        throw invalid('method', 'Gotovinski povraćaj samo za plaćanje pouzećem.');
      }
      const refund = await tx.refund.create({
        data: {
          orderId,
          paymentIntentId: dto.method === 'ORIGINAL_PAYMENT' ? intent!.id : null,
          method: dto.method,
          amount: amount.toFixed(2),
          reason: dto.reason.trim(),
          requestedById: actorId,
        },
      });
      await this.audit.record(
        {
          action: 'refund.create',
          entityType: 'Order',
          entityId: orderId,
          actorUserId: actorId,
          after: dto,
          reason: dto.reason,
          request: req,
        },
        tx,
      );
      if (dto.method !== 'ORIGINAL_PAYMENT') await this.succeed(tx, refund.id, null);
      return { refund, paymentReference: intent?.providerReference ?? null };
    });
    if (pending.refund.method === 'ORIGINAL_PAYMENT') {
      try {
        const result = await this.provider.refund({
          refundId: pending.refund.id,
          paymentReference: pending.paymentReference!,
          amount: amount.toFixed(2),
          currency: 'RSD',
        });
        await this.prisma.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "order" WHERE "id" = ${orderId}::uuid FOR UPDATE`;
          await this.succeed(tx, pending.refund.id, result.providerReference);
        });
      } catch (error) {
        await this.prisma.refund.update({
          where: { id: pending.refund.id },
          data: {
            status: 'FAILED',
            completedAt: new Date(),
            failureReason: (error instanceof Error ? error.message : String(error)).slice(0, 300),
          },
        });
      }
    }
    return this.toDto(
      await this.prisma.refund.findUniqueOrThrow({ where: { id: pending.refund.id } }),
    );
  }

  /** Ledger, credit, order status, timeline and fiscal receipt for a completed refund. */
  private async succeed(tx: TDb, refundId: string, providerReference: string | null) {
    const refund = await tx.refund.update({
      where: { id: refundId },
      data: { status: 'SUCCEEDED', completedAt: new Date(), providerReference },
      include: { order: { include: { subscription: true } } },
    });
    const amount = dec(refund.amount);
    const order = refund.order;
    await tx.financialLedgerEntry.create({
      data: {
        orderId: order.id,
        paymentIntentId: refund.paymentIntentId,
        type: refund.method === 'CREDIT' ? 'CREDIT' : 'REFUND',
        amount: amount.toFixed(2),
        note: `${refund.method} · ${refund.reason}`.slice(0, 300),
      },
    });
    if (refund.method === 'CREDIT') {
      await tx.customerCreditEntry.create({
        data: {
          userId: order.userId,
          amount: amount.toFixed(2),
          reason: refund.reason,
          orderId: order.id,
          refundId: refund.id,
          createdById: refund.requestedById,
        },
      });
    }
    const money = await orderMoney(tx, order.id);
    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: money.refundable.lte(0) ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
        version: { increment: 1 },
      },
    });
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: 'REFUNDED',
        data: { refundId, method: refund.method, amount: amount.toFixed(2) },
        actorUserId: refund.requestedById,
      },
    });
    // Credit is not a payment back: fiscal treatment of vouchers is for the accountant (ADR 013).
    if (refund.method !== 'CREDIT') {
      const finalIssued = await tx.fiscalDocument.count({
        where: { dedupeKey: `final:${order.id}` },
      });
      const advance = order.paymentMethod !== 'COD' && finalIssued === 0;
      await this.fiscal.enqueue(tx, {
        orderId: order.id,
        refundId,
        type: advance ? 'ADVANCE_REFUND' : 'NORMAL_REFUND',
        amount,
        dedupeKey: `refund:${refundId}`,
        label: `Povraćaj za ${order.number}`,
      });
    }
  }

  async credit(userId: string): Promise<CustomerCreditDto> {
    const entries = await this.prisma.customerCreditEntry.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return {
      balance: entries.reduce((acc: TDec, e) => acc.plus(dec(e.amount)), ZERO).toFixed(2),
      entries: entries.map((e) => ({
        amount: dec(e.amount).toFixed(2),
        reason: e.reason,
        createdAt: e.createdAt.toISOString(),
      })),
    };
  }
}
