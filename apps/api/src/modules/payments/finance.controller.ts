import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  AllowWithoutLegalAcceptance,
  CurrentPrincipal,
  RequirePermissions,
} from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import {
  CreateRefundDto,
  CustomerCreditDto,
  ReconciliationDto,
  RefundDto,
} from './dto/finance.dto.js';
import { ReconciliationService } from './reconciliation.service.js';
import { RefundsService } from './refunds.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('admin-finance')
@Controller()
export class FinanceController {
  constructor(
    private readonly refunds: RefundsService,
    private readonly reconciliation: ReconciliationService,
  ) {}

  @Get('admin/orders/:id/refunds')
  @RequirePermissions('payments.read')
  @ApiOperation({ operationId: 'listRefunds' })
  @ApiOkResponse({ type: [RefundDto] })
  list(@Param('id', uuid) id: string) {
    return this.refunds.list(id);
  }

  @Post('admin/orders/:id/refunds')
  @RequirePermissions('payment.refund')
  @ApiOperation({ operationId: 'createRefund' })
  @ApiOkResponse({ type: RefundDto })
  create(
    @Param('id', uuid) id: string,
    @Body() dto: CreateRefundDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.refunds.create(id, dto, p.userId, req);
  }

  @Get('admin/finance/reconciliation')
  @RequirePermissions('payments.read')
  @ApiOperation({ operationId: 'getReconciliation' })
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  @ApiOkResponse({ type: ReconciliationDto })
  reconcile(@Query('from') from?: string, @Query('to') to?: string) {
    return this.reconciliation.report(from ?? '', to ?? '');
  }

  @Get('me/credit')
  @AllowWithoutLegalAcceptance()
  @ApiOperation({ operationId: 'myCredit' })
  @ApiOkResponse({ type: CustomerCreditDto })
  credit(@CurrentPrincipal() p: TAuthPrincipal) {
    return this.refunds.credit(p.userId);
  }
}
