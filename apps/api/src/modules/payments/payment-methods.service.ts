import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { dec } from '../catalog/calc/decimal.js';
import type {
  PaymentMethodConfigDto,
  PaymentMethodOptionDto,
  TPaymentMethod,
  UpdatePaymentMethodDto,
} from './dto/payments.dto.js';
import { type IPaymentProvider, PAYMENT_PROVIDER } from './providers/payment-provider.js';

/** Methods with a working flow in this build (bank transfer needs bank-feed reconciliation). */
const IMPLEMENTED: ReadonlySet<TPaymentMethod> = new Set(['CARD', 'IPS', 'COD']);

export type TQuoteForPayment = {
  consumptionDays: number;
  totalAmount: { toString(): string };
  cityId: string;
};

/** Admin-switchable payment methods; the server enforces eligibility at checkout (§13.1). */
@Injectable()
export class PaymentMethodsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: IPaymentProvider,
  ) {}

  async list(): Promise<PaymentMethodConfigDto[]> {
    const rows = await this.prisma.paymentMethodConfig.findMany({
      orderBy: { displayOrder: 'asc' },
    });
    return rows.map((r) => ({
      method: r.method,
      isEnabled: r.isEnabled,
      displayOrder: r.displayOrder,
      label: r.label,
      description: r.description,
      provider: r.provider,
      cityIds: r.cityIds,
      maxConsumptionDays: r.maxConsumptionDays,
      maxAmount: r.maxAmount?.toFixed(2) ?? null,
      implemented: IMPLEMENTED.has(r.method),
    }));
  }

  async update(method: TPaymentMethod, dto: UpdatePaymentMethodDto, actorId: string, req: Request) {
    const before = await this.prisma.paymentMethodConfig.findUnique({ where: { method } });
    if (!before) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    if (dto.isEnabled && !IMPLEMENTED.has(method)) {
      throw new AppException(
        'PAYMENT_METHOD_UNAVAILABLE',
        HttpStatus.UNPROCESSABLE_ENTITY,
        'Ovaj način plaćanja još nije podržan (potrebno usklađivanje sa bankom).',
      );
    }
    const { reason, ...data } = dto;
    await this.prisma.$transaction(async (tx) => {
      await tx.paymentMethodConfig.update({
        where: { method },
        data: {
          ...data,
          maxConsumptionDays: dto.maxConsumptionDays ?? null,
          maxAmount: dto.maxAmount ?? null,
          updatedById: actorId,
        },
      });
      await this.audit.record(
        {
          action: 'settings.payment_method.update',
          entityType: 'PaymentMethodConfig',
          entityId: method,
          actorUserId: actorId,
          before: { ...before, maxAmount: before.maxAmount?.toFixed(2) ?? null },
          after: data,
          reason,
          request: req,
        },
        tx,
      );
    });
    return this.list();
  }

  /** Every enabled method with eligibility for one quote (disabled ones are not listed). */
  async options(quote: TQuoteForPayment): Promise<PaymentMethodOptionDto[]> {
    const rows = await this.prisma.paymentMethodConfig.findMany({
      where: { isEnabled: true },
      orderBy: { displayOrder: 'asc' },
    });
    return rows
      .filter((r) => IMPLEMENTED.has(r.method))
      .map((r) => {
        const reason =
          r.cityIds.length > 0 && !r.cityIds.includes(quote.cityId)
            ? 'Nije dostupno u vašem gradu.'
            : r.maxConsumptionDays !== null && quote.consumptionDays > r.maxConsumptionDays
              ? `Dostupno za pakete do ${r.maxConsumptionDays} dana.`
              : r.maxAmount !== null && dec(quote.totalAmount).gt(dec(r.maxAmount))
                ? `Dostupno za iznose do ${r.maxAmount.toFixed(0)} RSD.`
                : null;
        return {
          method: r.method,
          label: r.label,
          description: r.description,
          eligible: reason === null,
          reason,
          providerLabel: r.method === 'COD' ? null : this.provider.label,
        };
      });
  }

  async assertEligible(method: TPaymentMethod, quote: TQuoteForPayment) {
    const option = (await this.options(quote)).find((o) => o.method === method);
    if (!option?.eligible) {
      throw new AppException(
        'PAYMENT_METHOD_UNAVAILABLE',
        HttpStatus.UNPROCESSABLE_ENTITY,
        option?.reason ?? undefined,
      );
    }
  }
}
