import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, RequirePermissions } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { ReasonDto } from '../admin/dto/admin.dto.js';
import { AdminSubscriptionsService } from './admin-subscriptions.service.js';
import {
  AdminChangeRequestDto,
  AdminSubscriptionDetailDto,
  AdminSubscriptionPageDto,
  CreateClosureDto,
  CreateCutoffPolicyDto,
  DayOptionsDto,
  DecideChangeRequestDto,
  KitchenScheduleDto,
  StaffSelectDto,
} from './dto/calendar.dto.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('admin-subscriptions')
@Controller('admin')
export class AdminSubscriptionsController {
  constructor(private readonly subs: AdminSubscriptionsService) {}

  @Get('subscriptions')
  @RequirePermissions('subscriptions.read')
  @ApiOperation({ operationId: 'listSubscriptions' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiOkResponse({ type: AdminSubscriptionPageDto })
  list(@Query('search') search?: string, @Query('page') page?: string) {
    return this.subs.list({ search, page: page ? Number(page) || 1 : 1 });
  }

  @Get('subscriptions/:id')
  @RequirePermissions('subscriptions.read')
  @ApiOperation({ operationId: 'getSubscription' })
  @ApiOkResponse({ type: AdminSubscriptionDetailDto })
  detail(@Param('id', uuid) id: string) {
    return this.subs.detail(id);
  }

  @Get('consumption-days/:id/options')
  @RequirePermissions('subscriptions.read')
  @ApiOperation({ operationId: 'getAdminDayOptions' })
  @ApiOkResponse({ type: DayOptionsDto })
  dayOptions(@Param('id', uuid) id: string) {
    return this.subs.dayOptions(id);
  }

  @Put('meal-selections/:id')
  @RequirePermissions('customers.write')
  @ApiOperation({ operationId: 'staffSelectMeal' })
  @ApiOkResponse({ type: AdminSubscriptionDetailDto })
  select(
    @Param('id', uuid) id: string,
    @Body() dto: StaffSelectDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.subs.staffSelect(id, dto.menuOptionId, dto.reason, p.userId, req);
  }

  @Post('consumption-days/:id/skip')
  @HttpCode(200)
  @RequirePermissions('customers.write')
  @ApiOperation({ operationId: 'staffSkipDay' })
  @ApiOkResponse({ type: AdminSubscriptionDetailDto })
  skip(
    @Param('id', uuid) id: string,
    @Body() dto: ReasonDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.subs.staffSkip(id, dto.reason, p.userId, req);
  }

  @Get('change-requests')
  @RequirePermissions('subscriptions.read')
  @ApiOperation({ operationId: 'listChangeRequests' })
  @ApiQuery({ name: 'status', required: false })
  @ApiOkResponse({ type: [AdminChangeRequestDto] })
  changeRequests(@Query('status') status?: string) {
    const valid = ['PENDING_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED'];
    return this.subs.changeRequests(status && valid.includes(status) ? status : undefined);
  }

  @Post('change-requests/:id/decision')
  @HttpCode(200)
  @RequirePermissions('customers.write')
  @ApiOperation({ operationId: 'decideChangeRequest' })
  @ApiOkResponse({ type: AdminChangeRequestDto })
  decide(
    @Param('id', uuid) id: string,
    @Body() dto: DecideChangeRequestDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.subs.decide(id, dto.decision, dto.reason, p.userId, req);
  }

  @Get('kitchens/:id/schedule')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getKitchenSchedule' })
  @ApiOkResponse({ type: KitchenScheduleDto })
  schedule(@Param('id', uuid) id: string) {
    return this.subs.kitchenSchedule(id);
  }

  @Post('kitchens/:id/cutoff-policies')
  @RequirePermissions('production.lock')
  @ApiOperation({ operationId: 'addCutoffPolicy' })
  @ApiOkResponse({ type: KitchenScheduleDto })
  addPolicy(
    @Param('id', uuid) id: string,
    @Body() dto: CreateCutoffPolicyDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.subs.addPolicy(id, dto, p.userId, req);
  }

  @Post('kitchens/:id/closures')
  @RequirePermissions('production.lock')
  @ApiOperation({ operationId: 'addKitchenClosure' })
  @ApiOkResponse({ type: KitchenScheduleDto })
  addClosure(
    @Param('id', uuid) id: string,
    @Body() dto: CreateClosureDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.subs.addClosure(id, dto, p.userId, req);
  }

  @Delete('kitchen-closures/:id')
  @RequirePermissions('production.lock')
  @ApiOperation({ operationId: 'removeKitchenClosure' })
  @ApiOkResponse({ type: KitchenScheduleDto })
  removeClosure(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.subs.removeClosure(id, p.userId, req);
  }
}
