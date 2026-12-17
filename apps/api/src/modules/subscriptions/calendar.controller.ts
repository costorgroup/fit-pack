import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  AllowWithoutLegalAcceptance,
  CurrentPrincipal,
  HouseholdScoped,
} from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { QuoteDto } from '../pricing/dto/pricing.dto.js';
import { CalendarService } from './calendar.service.js';
import { RenewalService } from './renewal.service.js';
import { RenewalDto, RenewDto } from './dto/renewal.dto.js';
import {
  CalendarDto,
  CalendarQueryDto,
  ChangeRequestDto,
  CreateChangeRequestDto,
  DayOptionsDto,
  OverviewDto,
  SelectMealDto,
} from './dto/calendar.dto.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('calendar')
@HouseholdScoped()
@Controller('me')
export class CalendarController {
  constructor(
    private readonly calendar: CalendarService,
    private readonly renewals: RenewalService,
  ) {}

  @Get('overview')
  @AllowWithoutLegalAcceptance()
  @ApiOperation({
    operationId: 'getMyOverview',
    summary: 'Next cutoff, next delivery, action items',
  })
  @ApiOkResponse({ type: OverviewDto })
  overview(@CurrentPrincipal() p: TAuthPrincipal) {
    return this.calendar.overview(p.userId);
  }

  @Get('subscriptions/:id/renewal')
  @ApiOperation({
    operationId: 'getRenewal',
    summary: 'When the plan ends, until when to renew without a pause, plans at today’s prices',
  })
  @ApiOkResponse({ type: RenewalDto })
  renewal(@CurrentPrincipal() p: TAuthPrincipal, @Param('id', uuid) id: string) {
    return this.renewals.status(p.userId, id);
  }

  @Post('subscriptions/:id/renewal')
  @ApiOperation({
    operationId: 'renewSubscription',
    summary: 'One-click renewal: a quote for the same plan, starting right after the current one',
  })
  @ApiCreatedResponse({ type: QuoteDto })
  renew(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Body() dto: RenewDto,
  ) {
    return this.renewals.renew(p.userId, p.emailVerified, id, dto.durationId);
  }

  @Get('calendar')
  @ApiOperation({ operationId: 'getMyCalendar' })
  @ApiOkResponse({ type: CalendarDto })
  get(@CurrentPrincipal() p: TAuthPrincipal, @Query() q: CalendarQueryDto) {
    return this.calendar.calendar(p.userId, q.from, q.to);
  }

  @Get('consumption-days/:id/options')
  @ApiOperation({ operationId: 'getDayOptions' })
  @ApiOkResponse({ type: DayOptionsDto })
  options(@CurrentPrincipal() p: TAuthPrincipal, @Param('id', uuid) id: string) {
    return this.calendar.dayOptions(p.userId, id);
  }

  @Put('meal-selections/:dayId/:slotCode')
  @ApiOperation({ operationId: 'selectMeal' })
  @ApiOkResponse({ type: DayOptionsDto })
  select(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('dayId', uuid) dayId: string,
    @Param('slotCode') slotCode: string,
    @Body() dto: SelectMealDto,
  ) {
    return this.calendar.selectMeal(
      p.userId,
      dayId,
      slotCode.slice(0, 32),
      dto.menuOptionId,
      dto.expectedVersion,
    );
  }

  @Post('consumption-days/:id/skip')
  @HttpCode(200)
  @ApiOperation({ operationId: 'skipDay' })
  @ApiOkResponse({ type: CalendarDto })
  skip(@CurrentPrincipal() p: TAuthPrincipal, @Param('id', uuid) id: string, @Req() req: Request) {
    return this.calendar.skip(p.userId, id, req);
  }

  @Post('consumption-days/:id/unskip')
  @HttpCode(200)
  @ApiOperation({ operationId: 'unskipDay' })
  @ApiOkResponse({ type: CalendarDto })
  unskip(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Req() req: Request,
  ) {
    return this.calendar.unskip(p.userId, id, req);
  }

  @Post('change-requests')
  @AllowWithoutLegalAcceptance()
  @ApiOperation({ operationId: 'createChangeRequest' })
  @ApiOkResponse({ type: ChangeRequestDto })
  createRequest(@CurrentPrincipal() p: TAuthPrincipal, @Body() dto: CreateChangeRequestDto) {
    return this.calendar.createChangeRequest(p.userId, dto);
  }

  @Get('change-requests')
  @AllowWithoutLegalAcceptance()
  @ApiOperation({ operationId: 'listMyChangeRequests' })
  @ApiOkResponse({ type: [ChangeRequestDto] })
  requests(@CurrentPrincipal() p: TAuthPrincipal) {
    return this.calendar.changeRequests(p.userId);
  }
}
