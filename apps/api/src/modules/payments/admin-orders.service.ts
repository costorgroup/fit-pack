import { HttpStatus, Injectable } from '@nestjs/common';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { AdminOrderDetailDto, AdminOrderPageDto } from './dto/payments.dto.js';
import { orderInclude, toOrderDto } from './order-view.js';

/** Staff order views (spec §15.2); payment and money history are read-only here. */
@Injectable()
export class AdminOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: {
    status?: string;
    search?: string;
    page?: number;
  }): Promise<AdminOrderPageDto> {
    const page = Math.max(1, query.page ?? 1);
    const term = query.search?.trim();
    const where: Prisma.OrderWhereInput = {
      ...(query.status ? { status: query.status as 'CONFIRMED' } : {}),
      ...(term
        ? {
            OR: [
              { number: { contains: term.toUpperCase() } },
              { user: { email: { contains: term, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const rows = await this.prisma.order.findMany({
      where,
      include: {
        user: { select: { email: true } },
        quote: { include: { packagePrice: { include: { packageTemplate: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * 25,
      take: 25,
    });
    return {
      total: await this.prisma.order.count({ where }),
      items: rows.map((o) => ({
        id: o.id,
        number: o.number,
        customerEmail: o.user.email,
        status: o.status,
        paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod,
        totalAmount: o.totalAmount.toFixed(2),
        packageName: o.quote.packagePrice.packageTemplate.name,
        createdAt: o.createdAt.toISOString(),
      })),
    };
  }

  async detail(id: string): Promise<AdminOrderDetailDto> {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        ...orderInclude,
        user: { select: { email: true } },
        events: { orderBy: { createdAt: 'asc' } },
        ledgerEntries: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    return {
      ...toOrderDto(order),
      customerEmail: order.user.email,
      address: order.addressSnapshot as Record<string, unknown>,
      events: order.events.map((e) => ({
        type: e.type,
        data: (e.data as Record<string, unknown> | null) ?? null,
        createdAt: e.createdAt.toISOString(),
      })),
      ledger: order.ledgerEntries.map((l) => ({
        type: l.type,
        amount: l.amount.toFixed(2),
        note: l.note,
        createdAt: l.createdAt.toISOString(),
      })),
    };
  }
}
