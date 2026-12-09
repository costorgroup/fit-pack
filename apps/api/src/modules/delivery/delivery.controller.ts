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
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, RequirePermissions } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { ReasonDto } from '../admin/dto/admin.dto.js';
import { dateParam } from '../kitchen/production.controller.js';
import { DispatchService } from './dispatch.service.js';
import {
  AssignRouteDto,
  CashShiftDto,
  CreateVehicleDto,
  DeliveryExceptionDto,
  DriverDto,
  OperationsReportDto,
  PlanRoutesDto,
  ReconcileCashDto,
  ReorderStopsDto,
  ResolveExceptionDto,
  ReoptimizeResultDto,
  RouteDto,
  RoutePathDto,
  MoveStopDto,
  ShipmentDto,
  SyncShipmentsDto,
  UpsertDriverDto,
  VehicleDto,
} from './dto/delivery.dto.js';
import { ReportsService } from './reports.service.js';
import { RoutesService } from './routes.service.js';
import { SettlementService } from './settlement.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('admin-delivery')
@Controller('admin')
export class DeliveryController {
  constructor(
    private readonly dispatch: DispatchService,
    private readonly routes: RoutesService,
    private readonly settlement: SettlementService,
    private readonly reports: ReportsService,
  ) {}

  // ── Shipments ──────────────────────────────────────────────────────────────

  @Get('kitchens/:id/shipments')
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'listShipments' })
  @ApiQuery({ name: 'date', required: true })
  @ApiOkResponse({ type: [ShipmentDto] })
  shipments(@Param('id', uuid) id: string, @Query('date') date?: string) {
    return this.dispatch.list(id, dateParam(date));
  }

  @Post('shipments/plan')
  @HttpCode(200)
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'planShipments' })
  @ApiOkResponse({ type: [ShipmentDto] })
  planShipments(
    @Body() dto: SyncShipmentsDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.dispatch.syncAndList(dto.kitchenId, dateParam(dto.date), p.userId, req);
  }

  // ── Routes ─────────────────────────────────────────────────────────────────

  @Get('kitchens/:id/routes')
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'listRoutes' })
  @ApiQuery({ name: 'date', required: true })
  @ApiOkResponse({ type: [RouteDto] })
  listRoutes(@Param('id', uuid) id: string, @Query('date') date?: string) {
    return this.routes.list(id, dateParam(date));
  }

  @Post('routes/plan')
  @HttpCode(200)
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'planRoutes' })
  @ApiOkResponse({ type: [RouteDto] })
  plan(@Body() dto: PlanRoutesDto, @CurrentPrincipal() p: TAuthPrincipal, @Req() req: Request) {
    return this.routes.plan({ ...dto, date: dateParam(dto.date) }, p.userId, req);
  }

  @Get('routes/:id')
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'getRoute' })
  @ApiOkResponse({ type: RouteDto })
  route(@Param('id', uuid) id: string) {
    return this.routes.route(id);
  }

  @Get('routes/:id/path')
  @RequirePermissions('delivery.assign')
  @ApiOperation({
    operationId: 'routePath',
    summary: 'Line to draw on the map (streets with OSRM, otherwise straight lines)',
  })
  @ApiOkResponse({ type: RoutePathDto })
  path(@Param('id', uuid) id: string) {
    return this.routes.path(id);
  }

  @Post('delivery-stops/:id/move')
  @HttpCode(200)
  @RequirePermissions('delivery.assign')
  @ApiOperation({
    operationId: 'moveDeliveryStop',
    summary: "Move a customer stop to another driver's planned route; both are re-ordered",
  })
  @ApiOkResponse({ type: [RouteDto] })
  moveStop(
    @Param('id', uuid) id: string,
    @Body() dto: MoveStopDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.routes.moveStop(id, dto.toRouteId, p.userId, req);
  }

  @Post('routes/:id/assign')
  @HttpCode(200)
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'assignRoute' })
  @ApiOkResponse({ type: RouteDto })
  assign(
    @Param('id', uuid) id: string,
    @Body() dto: AssignRouteDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.routes.assign(id, dto, p.userId, req);
  }

  @Put('routes/:id/stops')
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'reorderRouteStops' })
  @ApiOkResponse({ type: RouteDto })
  reorder(
    @Param('id', uuid) id: string,
    @Body() dto: ReorderStopsDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.routes.reorder(id, dto.stopIds, p.userId, req);
  }

  @Post('routes/:id/reoptimize')
  @HttpCode(200)
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'reoptimizeRoute' })
  @ApiOkResponse({ type: ReoptimizeResultDto })
  async reoptimize(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    const r = await this.routes.reoptimize(id, p.userId, req);
    return {
      ...r,
      changed: r.before.join() !== r.after.join(),
      route: await this.routes.route(id),
    };
  }

  @Post('routes/:id/cancel')
  @HttpCode(204)
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'cancelRoute' })
  async cancel(
    @Param('id', uuid) id: string,
    @Body() dto: ReasonDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    await this.routes.cancel(id, dto.reason, p.userId, req);
  }

  // ── Drivers and vehicles ───────────────────────────────────────────────────

  @Get('kitchens/:id/vehicles')
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'listVehicles' })
  @ApiOkResponse({ type: [VehicleDto] })
  vehicles(@Param('id', uuid) id: string) {
    return this.routes.vehicles(id);
  }

  @Post('kitchens/:id/vehicles')
  @RequirePermissions('delivery.settings')
  @ApiOperation({ operationId: 'createVehicle' })
  @ApiOkResponse({ type: [VehicleDto] })
  createVehicle(
    @Param('id', uuid) id: string,
    @Body() dto: CreateVehicleDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.routes.createVehicle(id, dto, p.userId, req);
  }

  @Get('kitchens/:id/drivers')
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'listDrivers' })
  @ApiOkResponse({ type: [DriverDto] })
  drivers(@Param('id', uuid) id: string) {
    return this.routes.drivers(id);
  }

  @Put('kitchens/:id/drivers/:userId')
  @RequirePermissions('delivery.settings')
  @ApiOperation({ operationId: 'upsertDriver' })
  @ApiOkResponse({ type: [DriverDto] })
  upsertDriver(
    @Param('id', uuid) id: string,
    @Param('userId', uuid) userId: string,
    @Body() dto: UpsertDriverDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.routes.upsertDriver(id, userId, dto, p.userId, req);
  }

  // ── Exceptions and cash ────────────────────────────────────────────────────

  @Get('kitchens/:id/delivery-exceptions')
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'listDeliveryExceptions' })
  @ApiQuery({ name: 'status', required: false, enum: ['OPEN', 'RESOLVED'] })
  @ApiOkResponse({ type: [DeliveryExceptionDto] })
  exceptions(@Param('id', uuid) id: string, @Query('status') status?: string) {
    return this.settlement.exceptions(
      id,
      status === 'OPEN' || status === 'RESOLVED' ? status : undefined,
    );
  }

  @Post('delivery-exceptions/:id/resolve')
  @HttpCode(200)
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'resolveDeliveryException' })
  @ApiOkResponse({ type: [DeliveryExceptionDto] })
  resolve(
    @Param('id', uuid) id: string,
    @Body() dto: ResolveExceptionDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.settlement.resolve(id, dto, p.userId, req);
  }

  @Get('kitchens/:id/cash-settlements')
  @RequirePermissions('cash.settle')
  @ApiOperation({ operationId: 'listCashSettlements' })
  @ApiQuery({ name: 'date', required: true })
  @ApiOkResponse({ type: [CashShiftDto] })
  shifts(@Param('id', uuid) id: string, @Query('date') date?: string) {
    return this.settlement.shifts(id, dateParam(date));
  }

  @Post('cash-settlements/:id/reconcile')
  @HttpCode(200)
  @RequirePermissions('cash.settle')
  @ApiOperation({ operationId: 'reconcileCashSettlement' })
  @ApiOkResponse({ type: CashShiftDto })
  reconcile(
    @Param('id', uuid) id: string,
    @Body() dto: ReconcileCashDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.settlement.reconcile(id, dto, p.userId, req);
  }

  // ── Reports ────────────────────────────────────────────────────────────────

  @Get('kitchens/:id/reports/operations')
  @RequirePermissions('delivery.assign')
  @ApiOperation({ operationId: 'getOperationsReport' })
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  @ApiOkResponse({ type: OperationsReportDto })
  report(@Param('id', uuid) id: string, @Query('from') from?: string, @Query('to') to?: string) {
    return this.reports.operations(id, from ?? '', to ?? '');
  }
}
