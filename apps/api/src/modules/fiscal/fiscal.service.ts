import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { dec, type TDec } from '../catalog/calc/decimal.js';
import { FISCAL_PROVIDER, type IFiscalProvider, type TFiscalItem } from './fiscal-provider.js';

type TDb = Prisma.TransactionClient;
type TType = 'ADVANCE_SALE' | 'ADVANCE_REFUND' | 'NORMAL_SALE' | 'NORMAL_REFUND';

/** Attempts before a document stops retrying automatically (an alert stays open). */
export const MAX_ATTEMPTS = 8;
/** Backoff: 1, 2, 4 … minutes, at most an hour. */
export const backoffMinutes = (attempts: number) => Math.min(60, 2 ** Math.max(0, attempts - 1));

/**
 * Fiscal receipts (spec §13.4, ADR 013). Business events enqueue a document inside their own
 * transaction (unique dedupe key: never twice); a job issues them through the provider with
 * retries and backoff. An issued document is final (database trigger).
 */
@Injectable()
export class FiscalService {
  private readonly logger = new Logger('Fiscal');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(FISCAL_PROVIDER) private readonly provider: IFiscalProvider,
  ) {}

  get providerName() {
    return this.provider.name;
  }
  get providerLabel() {
    return this.provider.label;
  }

  /** Items from the order lines, scaled to `amount` when it is a part of the order. */
  private async items(
    db: TDb,
    orderId: string,
    amount: TDec,
    label?: string,
  ): Promise<TFiscalItem[]> {
    const order = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { lines: { orderBy: { sortOrder: 'asc' } } },
    });
    if (label || !dec(order.totalAmount).eq(amount)) {
      return [
        {
          label: label ?? 'Paket obroka (deo)',
          amount: amount.toFixed(2),
          vatRatePercent: dec(order.vatRatePercent).toFixed(2),
        },
      ];
    }
    return order.lines.map((l) => ({
      label: l.label,
      amount: dec(l.amount).toFixed(2),
      vatRatePercent: dec(l.vatRatePercent).toFixed(2),
    }));
  }

  async enqueue(
    db: TDb,
    input: {
      orderId: string;
      refundId?: string;
      type: TType;
      amount: TDec;
      dedupeKey: string;
      label?: string;
    },
  ) {
    const existing = await db.fiscalDocument.findUnique({ where: { dedupeKey: input.dedupeKey } });
    if (existing) return existing;
    const order = await db.order.findUniqueOrThrow({ where: { id: input.orderId } });
    return db.fiscalDocument.create({
      data: {
        orderId: input.orderId,
        refundId: input.refundId ?? null,
        type: input.type,
        dedupeKey: input.dedupeKey,
        amount: input.amount.toFixed(2),
        vatRatePercent: order.vatRatePercent,
        paymentMethod: order.paymentMethod,
        items: (await this.items(
          db,
          input.orderId,
          input.amount,
          input.label,
        )) as unknown as Prisma.InputJsonValue,
        provider: this.provider.name,
      },
    });
  }

  /** Issues due documents (job); each in its own transaction, SKIP LOCKED for parallel runs. */
  async processDue(now = new Date(), limit = 20): Promise<{ issued: number; failed: number }> {
    let issued = 0;
    let failed = 0;
    for (let i = 0; i < limit; i += 1) {
      const result = await this.prisma.$transaction(async (tx) => {
        const [due] = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "fiscal_document"
          WHERE "status" IN ('PENDING', 'FAILED') AND "nextAttemptAt" <= ${now} AND "attempts" < ${MAX_ATTEMPTS}
          ORDER BY "nextAttemptAt" LIMIT 1 FOR UPDATE SKIP LOCKED`;
        if (!due) return null;
        return this.issueOne(tx, due.id, now);
      });
      if (result === null) break;
      if (result) issued += 1;
      else failed += 1;
    }
    return { issued, failed };
  }

  private async issueOne(tx: TDb, id: string, now: Date): Promise<boolean> {
    const doc = await tx.fiscalDocument.findUniqueOrThrow({
      where: { id },
      include: { order: true },
    });
    try {
      const receipt = await this.provider.issue({
        documentId: doc.id,
        type: doc.type,
        orderNumber: doc.order.number,
        amount: dec(doc.amount).toFixed(2),
        paymentMethod: doc.paymentMethod,
        items: doc.items as unknown as TFiscalItem[],
      });
      await tx.fiscalDocument.update({
        where: { id },
        data: {
          status: 'ISSUED',
          attempts: { increment: 1 },
          receiptNumber: receipt.receiptNumber,
          verificationUrl: receipt.verificationUrl,
          issuedAt: receipt.issuedAt,
          lastError: null,
        },
      });
      await tx.orderEvent.create({
        data: {
          orderId: doc.orderId,
          type: 'FISCAL_ISSUED',
          data: { documentId: id, receiptNumber: receipt.receiptNumber, type: doc.type },
        },
      });
      return true;
    } catch (error) {
      const attempts = doc.attempts + 1;
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Fiscal document ${id} failed (attempt ${attempts}): ${message}`);
      await tx.fiscalDocument.update({
        where: { id },
        data: {
          status: 'FAILED',
          attempts,
          lastError: message.slice(0, 500),
          nextAttemptAt: new Date(now.getTime() + backoffMinutes(attempts) * 60_000),
        },
      });
      return false;
    }
  }

  /** Staff retry: the next job run picks it up (also after the automatic attempts ran out). */
  async retry(id: string) {
    const doc = await this.prisma.fiscalDocument.findUnique({ where: { id } });
    if (!doc) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    if (doc.status === 'ISSUED')
      throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Račun je već izdat.');
    await this.prisma.fiscalDocument.update({
      where: { id },
      data: { nextAttemptAt: new Date(), attempts: Math.min(doc.attempts, MAX_ATTEMPTS - 1) },
    });
  }
}
