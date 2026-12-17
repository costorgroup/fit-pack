import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  type RawBodyRequest,
  Req,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import {
  AllowWithoutLegalAcceptance,
  CurrentPrincipal,
  HouseholdScoped,
  OwnAccountOnly,
  Public,
} from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { CheckoutService } from './checkout.service.js';
import {
  CheckoutDto,
  CreateCheckoutDto,
  CreateGroupCheckoutDto,
  GroupCheckoutDto,
  OrderDto,
  PaymentMethodOptionDto,
  WebhookAckDto,
} from './dto/payments.dto.js';
import { WebhooksService } from './webhooks.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('checkout')
@HouseholdScoped()
@Controller()
export class PaymentsController {
  constructor(
    private readonly checkout: CheckoutService,
    private readonly webhooks: WebhooksService,
  ) {}

  @Get('me/payment-methods')
  @ApiOperation({ operationId: 'listPaymentMethodsForQuote' })
  @ApiQuery({ name: 'quoteId', required: true })
  @ApiOkResponse({ type: [PaymentMethodOptionDto] })
  methods(@CurrentPrincipal() p: TAuthPrincipal, @Query('quoteId', uuid) quoteId: string) {
    return this.checkout.paymentOptions(p.userId, quoteId);
  }

  @Post('checkouts')
  @ApiOperation({ operationId: 'createCheckout' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Unique per checkout attempt',
  })
  @ApiCreatedResponse({ type: CheckoutDto })
  create(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: CreateCheckoutDto,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.checkout.checkout(p.userId, p.emailVerified, dto, key);
  }

  @Post('checkouts/household')
  @OwnAccountOnly()
  @ApiOperation({
    operationId: 'createGroupCheckout',
    summary: 'Pay for several household members at once (one payment, one order each)',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: GroupCheckoutDto })
  createGroup(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: CreateGroupCheckoutDto,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.checkout.groupCheckout(p.userId, p.emailVerified, dto, key);
  }

  @Get('checkouts/household/:groupId')
  @OwnAccountOnly()
  @ApiOperation({ operationId: 'getGroupCheckout' })
  @ApiOkResponse({ type: GroupCheckoutDto })
  groupStatus(@CurrentPrincipal() p: TAuthPrincipal, @Param('groupId', uuid) groupId: string) {
    return this.checkout.groupStatus(p.userId, groupId);
  }

  @Get('checkouts/:id')
  @ApiOperation({
    operationId: 'getCheckout',
    summary: 'Order and payment status (poll after redirect)',
  })
  @ApiOkResponse({ type: CheckoutDto })
  status(@CurrentPrincipal() p: TAuthPrincipal, @Param('id', uuid) id: string) {
    return this.checkout.status(p.userId, id);
  }

  @Post('payments/:orderId/start')
  @HttpCode(200)
  @ApiOperation({ operationId: 'retryPayment' })
  @ApiOkResponse({ type: CheckoutDto })
  retry(@CurrentPrincipal() p: TAuthPrincipal, @Param('orderId', uuid) orderId: string) {
    return this.checkout.retry(p.userId, orderId);
  }

  @Get('me/orders')
  @AllowWithoutLegalAcceptance()
  @ApiOperation({ operationId: 'listMyOrders' })
  @ApiOkResponse({ type: [OrderDto] })
  orders(@CurrentPrincipal() p: TAuthPrincipal) {
    return this.checkout.myOrders(p.userId);
  }

  @Post('payment-webhooks/:provider')
  @Public()
  @HttpCode(200)
  @ApiOperation({
    operationId: 'paymentWebhook',
    summary: 'Provider callback (signature verified)',
  })
  @ApiOkResponse({ type: WebhookAckDto })
  webhook(@Param('provider') provider: string, @Req() req: RawBodyRequest<Request>) {
    return this.webhooks.handle(provider, req.headers, req.rawBody);
  }
}
