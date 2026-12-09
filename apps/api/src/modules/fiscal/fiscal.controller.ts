import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../common/auth/auth.decorators.js';
import { PrismaService } from '../../database/prisma.service.js';
import { dec } from '../catalog/calc/decimal.js';
import { FiscalOverviewDto } from './fiscal.dto.js';
import { FiscalService } from './fiscal.service.js';

const STATUSES = ['PENDING', 'ISSUED', 'FAILED'] as const;

@ApiTags('admin-finance')
@Controller('admin/fiscal-documents')
export class FiscalController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fiscal: FiscalService,
  ) {}

  @Get()
  @RequirePermissions('fiscal.manage')
  @ApiOperation({ operationId: 'listFiscalDocuments' })
  @ApiQuery({ name: 'status', required: false, enum: STATUSES })
  @ApiOkResponse({ type: FiscalOverviewDto })
  async list(@Query('status') status?: string): Promise<FiscalOverviewDto> {
    const filter = STATUSES.find((s) => s === status);
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const rows = await this.prisma.fiscalDocument.findMany({
      where: filter ? { status: filter } : {},
      include: { order: { select: { number: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return {
      provider: this.fiscal.providerName,
      providerLabel: this.fiscal.providerLabel,
      isDevelopment: this.fiscal.providerName === 'development',
      pending: await this.prisma.fiscalDocument.count({ where: { status: 'PENDING' } }),
      failed: await this.prisma.fiscalDocument.count({ where: { status: 'FAILED' } }),
      issuedToday: await this.prisma.fiscalDocument.count({
        where: { status: 'ISSUED', issuedAt: { gte: startOfDay } },
      }),
      documents: rows.map((d) => ({
        id: d.id,
        orderId: d.orderId,
        orderNumber: d.order.number,
        type: d.type,
        status: d.status,
        amount: dec(d.amount).toFixed(2),
        vatRatePercent: dec(d.vatRatePercent).toFixed(2),
        paymentMethod: d.paymentMethod,
        provider: d.provider,
        attempts: d.attempts,
        lastError: d.lastError,
        receiptNumber: d.receiptNumber,
        verificationUrl: d.verificationUrl,
        issuedAt: d.issuedAt?.toISOString() ?? null,
        nextAttemptAt: d.nextAttemptAt.toISOString(),
        createdAt: d.createdAt.toISOString(),
      })),
    };
  }

  @Post(':id/retry')
  @HttpCode(204)
  @RequirePermissions('fiscal.manage')
  @ApiOperation({ operationId: 'retryFiscalDocument' })
  async retry(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    await this.fiscal.retry(id);
  }
}
