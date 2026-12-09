import { type Prisma } from '../../generated/prisma/client.js';
import type { OrderDto } from './dto/payments.dto.js';

export const orderInclude = {
  lines: { orderBy: { sortOrder: 'asc' } },
  paymentIntents: { orderBy: { createdAt: 'asc' } },
  subscription: { select: { id: true } },
  quote: { include: { packagePrice: { include: { packageTemplate: true } } } },
} satisfies Prisma.OrderInclude;

export type TOrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export const toOrderDto = (o: TOrderRow): OrderDto => ({
  id: o.id,
  number: o.number,
  status: o.status,
  paymentStatus: o.paymentStatus,
  paymentMethod: o.paymentMethod,
  currency: o.currency,
  totalAmount: o.totalAmount.toFixed(2),
  netAmount: o.netAmount.toFixed(2),
  vatAmount: o.vatAmount.toFixed(2),
  vatRatePercent: o.vatRatePercent.toFixed(2),
  lines: o.lines.map((l) => ({ code: l.code, label: l.label, amount: l.amount.toFixed(2) })),
  packageName: o.quote.packagePrice.packageTemplate.name,
  createdAt: o.createdAt.toISOString(),
  confirmedAt: o.confirmedAt?.toISOString() ?? null,
  expiresAt: o.expiresAt?.toISOString() ?? null,
  subscriptionId: o.subscription?.id ?? null,
  payments: o.paymentIntents.map((p) => ({
    id: p.id,
    method: p.method,
    status: p.status,
    amount: p.amount.toFixed(2),
    createdAt: p.createdAt.toISOString(),
    paidAt: p.paidAt?.toISOString() ?? null,
    failureReason: p.failureReason,
  })),
});
