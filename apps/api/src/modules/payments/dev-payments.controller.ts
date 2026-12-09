import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import { AppException } from '../../common/exceptions/app.exception.js';
import { Public } from '../../common/auth/auth.decorators.js';
import { PrismaService } from '../../database/prisma.service.js';
import { DevPaymentDto, DevPaymentOutcomeDto, WebhookAckDto } from './dto/payments.dto.js';
import { DevelopmentPaymentProvider } from './providers/development.provider.js';
import { PAYMENT_PROVIDER } from './providers/payment-provider.js';
import { WebhooksService } from './webhooks.service.js';
import { HttpStatus } from '@nestjs/common';

const uuid = new ParseUUIDPipe({ version: '4' });

/**
 * DEVELOPMENT payment "provider page" backend. Registered only outside production with the
 * development payment adapter (see AppModule). It emits a signed webhook to the same handler
 * a real provider would call; no money moves.
 */
@ApiTags('development')
@Controller('dev/payments')
export class DevPaymentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly webhooks: WebhooksService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: DevelopmentPaymentProvider,
  ) {}

  @Get('group/:groupId')
  @Public()
  @ApiOperation({ operationId: 'getDevGroupPayment' })
  @ApiOkResponse({ type: DevPaymentDto })
  async getGroup(@Param('groupId', uuid) groupId: string): Promise<DevPaymentDto> {
    const group = await this.prisma.paymentGroup.findUnique({
      where: { id: groupId },
      include: { intents: { take: 1 } },
    });
    if (!group || group.provider !== 'development')
      throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    return {
      intentId: group.id,
      orderId: group.intents[0]?.orderId ?? group.id,
      orderNumber: group.number,
      amount: group.amount.toFixed(2),
      method: group.method,
      status: group.status,
      providerLabel: this.provider.label,
    };
  }

  @Post('group/:groupId/complete')
  @Public()
  @HttpCode(200)
  @ApiOperation({ operationId: 'completeDevGroupPayment' })
  @ApiOkResponse({ type: WebhookAckDto })
  async completeGroup(@Param('groupId', uuid) groupId: string, @Body() dto: DevPaymentOutcomeDto) {
    const group = await this.prisma.paymentGroup.findUnique({ where: { id: groupId } });
    if (!group?.providerReference) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const { body, headers } = this.provider.buildWebhook({
      eventId: `dev_evt_${randomUUID()}`,
      type: dto.outcome === 'SUCCESS' ? 'payment.succeeded' : 'payment.failed',
      providerReference: group.providerReference,
      amount: group.amount.toFixed(2),
      currency: group.currency,
      orderNumber: group.number,
      failureReason: dto.outcome === 'FAILURE' ? 'Razvojna simulacija: odbijeno' : undefined,
    });
    return this.webhooks.handle('development', headers, body);
  }

  @Get(':intentId')
  @Public()
  @ApiOperation({ operationId: 'getDevPayment' })
  @ApiOkResponse({ type: DevPaymentDto })
  async get(@Param('intentId', uuid) intentId: string): Promise<DevPaymentDto> {
    const intent = await this.prisma.paymentIntent.findUnique({
      where: { id: intentId },
      include: { order: true },
    });
    if (!intent || intent.provider !== 'development')
      throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    return {
      intentId: intent.id,
      orderId: intent.orderId,
      orderNumber: intent.order.number,
      amount: intent.amount.toFixed(2),
      method: intent.method,
      status: intent.status,
      providerLabel: this.provider.label,
    };
  }

  @Post(':intentId/complete')
  @Public()
  @HttpCode(200)
  @ApiOperation({ operationId: 'completeDevPayment', summary: 'Simulate the provider outcome' })
  @ApiOkResponse({ type: WebhookAckDto })
  async complete(@Param('intentId', uuid) intentId: string, @Body() dto: DevPaymentOutcomeDto) {
    const intent = await this.prisma.paymentIntent.findUnique({
      where: { id: intentId },
      include: { order: true },
    });
    if (!intent?.providerReference) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const { body, headers } = this.provider.buildWebhook({
      eventId: `dev_evt_${randomUUID()}`,
      type: dto.outcome === 'SUCCESS' ? 'payment.succeeded' : 'payment.failed',
      providerReference: intent.providerReference,
      amount: intent.amount.toFixed(2),
      currency: intent.currency,
      orderNumber: intent.order.number,
      failureReason: dto.outcome === 'FAILURE' ? 'Razvojna simulacija: odbijeno' : undefined,
    });
    return this.webhooks.handle('development', headers, body);
  }
}
