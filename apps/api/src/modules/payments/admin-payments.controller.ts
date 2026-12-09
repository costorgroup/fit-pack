import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, RequirePermissions } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { AdminOrdersService } from './admin-orders.service.js';
import {
  AdminOrderDetailDto,
  AdminOrderPageDto,
  PAYMENT_METHOD_ENUM,
  PaymentMethodConfigDto,
  type TPaymentMethod,
  UpdatePaymentMethodDto,
} from './dto/payments.dto.js';
import { PaymentMethodsService } from './payment-methods.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('admin-orders')
@Controller('admin')
export class AdminPaymentsController {
  constructor(
    private readonly orders: AdminOrdersService,
    private readonly methods: PaymentMethodsService,
  ) {}

  @Get('orders')
  @RequirePermissions('orders.read')
  @ApiOperation({ operationId: 'listOrders' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiOkResponse({ type: AdminOrderPageDto })
  list(
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
  ) {
    const valid = ['PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'EXPIRED'];
    return this.orders.list({
      status: status && valid.includes(status) ? status : undefined,
      search,
      page: page ? Number(page) || 1 : 1,
    });
  }

  @Get('orders/:id')
  @RequirePermissions('orders.read')
  @ApiOperation({ operationId: 'getOrder' })
  @ApiOkResponse({ type: AdminOrderDetailDto })
  detail(@Param('id', uuid) id: string) {
    return this.orders.detail(id);
  }

  @Get('settings/payment-methods')
  @RequirePermissions('settings.payments')
  @ApiOperation({ operationId: 'listPaymentMethodConfigs' })
  @ApiOkResponse({ type: [PaymentMethodConfigDto] })
  configs() {
    return this.methods.list();
  }

  @Put('settings/payment-methods/:method')
  @RequirePermissions('settings.payments')
  @ApiOperation({ operationId: 'updatePaymentMethodConfig' })
  @ApiOkResponse({ type: [PaymentMethodConfigDto] })
  update(
    @Param('method', new ParseEnumPipe(PAYMENT_METHOD_ENUM)) method: TPaymentMethod,
    @Body() dto: UpdatePaymentMethodDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.methods.update(method, dto, p.userId, req);
  }
}
