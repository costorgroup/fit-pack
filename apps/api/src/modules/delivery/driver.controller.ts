import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, RequirePermissions } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { DriverService } from './driver.service.js';
import {
  CashShiftDto,
  CollectCodDto,
  DriverTodayDto,
  FailStopDto,
  PickupScanDto,
  ReoptimizeResultDto,
  RouteDto,
  RoutePathDto,
  StartRouteDto,
  SubmitCashShiftDto,
} from './dto/delivery.dto.js';

const uuid = new ParseUUIDPipe({ version: '4' });

/** Driver endpoints (spec §17.6): only the assigned driver may act on a route or stop. */
@ApiTags('driver')
@Controller('driver')
@RequirePermissions('delivery.confirm')
export class DriverController {
  constructor(private readonly driver: DriverService) {}

  @Get('today')
  @ApiOperation({ operationId: 'driverToday' })
  @ApiQuery({ name: 'date', required: false })
  @ApiOkResponse({ type: DriverTodayDto })
  today(@CurrentPrincipal() p: TAuthPrincipal, @Query('date') date?: string) {
    return this.driver.todayRoutes(p.userId, date);
  }

  @Get('routes/:id')
  @ApiOperation({ operationId: 'driverRoute' })
  @ApiOkResponse({ type: RouteDto })
  route(@Param('id', uuid) id: string, @CurrentPrincipal() p: TAuthPrincipal) {
    return this.driver.route(p.userId, id);
  }

  @Get('routes/:id/path')
  @ApiOperation({ operationId: 'driverRoutePath', summary: 'Map line of my route' })
  @ApiOkResponse({ type: RoutePathDto })
  path(@Param('id', uuid) id: string, @CurrentPrincipal() p: TAuthPrincipal) {
    return this.driver.path(p.userId, id);
  }

  @Post('routes/:id/pickup')
  @HttpCode(200)
  @ApiOperation({ operationId: 'driverPickup' })
  @ApiOkResponse({ type: RouteDto })
  pickup(
    @Param('id', uuid) id: string,
    @Body() dto: PickupScanDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.driver.pickup(p.userId, id, dto.code, req);
  }

  @Post('routes/:id/start')
  @HttpCode(200)
  @ApiOperation({ operationId: 'driverStartRoute' })
  @ApiOkResponse({ type: RouteDto })
  start(
    @Param('id', uuid) id: string,
    @Body() dto: StartRouteDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.driver.start(p.userId, id, dto.temperatureC, req);
  }

  @Post('routes/:id/reoptimize')
  @HttpCode(200)
  @ApiOperation({ operationId: 'driverReoptimizeRoute' })
  @ApiOkResponse({ type: ReoptimizeResultDto })
  reoptimize(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.driver.reoptimize(p.userId, id, req);
  }

  @Post('stops/:id/arrive')
  @HttpCode(200)
  @ApiOperation({ operationId: 'driverArrive' })
  @ApiOkResponse({ type: RouteDto })
  arrive(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.driver.arrive(p.userId, id, req);
  }

  @Post('stops/:id/cod-collect')
  @HttpCode(200)
  @ApiOperation({ operationId: 'driverCollectCod' })
  @ApiOkResponse({ type: RouteDto })
  collect(
    @Param('id', uuid) id: string,
    @Body() dto: CollectCodDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.driver.collect(p.userId, id, dto, req);
  }

  @Post('stops/:id/deliver')
  @HttpCode(200)
  @ApiOperation({ operationId: 'driverDeliver' })
  @ApiOkResponse({ type: RouteDto })
  deliver(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.driver.deliver(p.userId, id, req);
  }

  @Post('stops/:id/fail')
  @HttpCode(200)
  @ApiOperation({ operationId: 'driverFailStop' })
  @ApiOkResponse({ type: RouteDto })
  fail(
    @Param('id', uuid) id: string,
    @Body() dto: FailStopDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.driver.fail(p.userId, id, dto, req);
  }

  @Get('cash-shift')
  @ApiOperation({ operationId: 'driverCashShift' })
  @ApiQuery({ name: 'date', required: false })
  @ApiOkResponse({ type: CashShiftDto })
  cashShift(@CurrentPrincipal() p: TAuthPrincipal, @Query('date') date?: string) {
    return this.driver.cashShift(p.userId, date);
  }

  @Post('cash-shift/submit')
  @HttpCode(200)
  @ApiOperation({ operationId: 'driverSubmitCashShift' })
  @ApiOkResponse({ type: CashShiftDto })
  submit(
    @Body() dto: SubmitCashShiftDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.driver.submitShift(p.userId, dto, req);
  }
}
