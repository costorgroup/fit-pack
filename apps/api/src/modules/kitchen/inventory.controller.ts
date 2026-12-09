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
import {
  AdjustmentDto,
  CreateStorageLocationDto,
  GenerateProcurementDto,
  LotSearchResultDto,
  LotTraceDto,
  OpeningLotDto,
  ProcurementPlanDto,
  PurchaseOrderDto,
  QuarantineLotDto,
  ReceiveGoodsDto,
  SendPurchaseOrderDto,
  StockItemDto,
  StockMovementDto,
  StorageLocationDto,
  UnitTraceDto,
  UpdateProcurementItemDto,
} from './dto/kitchen.dto.js';
import { ProcurementService } from './procurement.service.js';
import { StockService } from './stock.service.js';
import { TraceabilityService } from './traceability.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });
const PO_STATUSES = ['DRAFT', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'];

@ApiTags('admin-inventory')
@Controller('admin')
export class InventoryController {
  constructor(
    private readonly stock: StockService,
    private readonly procurement: ProcurementService,
    private readonly trace: TraceabilityService,
  ) {}

  // ── Stock ──────────────────────────────────────────────────────────────────

  @Get('kitchens/:id/stock')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getStock' })
  @ApiOkResponse({ type: [StockItemDto] })
  stockLevels(@Param('id', uuid) id: string) {
    return this.stock.stock(id);
  }

  @Get('kitchens/:id/stock-movements')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listStockMovements' })
  @ApiQuery({ name: 'lotId', required: false })
  @ApiOkResponse({ type: [StockMovementDto] })
  movements(@Param('id', uuid) id: string, @Query('lotId') lotId?: string) {
    return this.stock.movements(id, lotId && /^[0-9a-f-]{36}$/i.test(lotId) ? lotId : undefined);
  }

  @Get('kitchens/:id/storage-locations')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listStorageLocations' })
  @ApiOkResponse({ type: [StorageLocationDto] })
  locations(@Param('id', uuid) id: string) {
    return this.stock.locations(id);
  }

  @Post('kitchens/:id/storage-locations')
  @RequirePermissions('stock.adjust')
  @ApiOperation({ operationId: 'createStorageLocation' })
  @ApiOkResponse({ type: [StorageLocationDto] })
  createLocation(
    @Param('id', uuid) id: string,
    @Body() dto: CreateStorageLocationDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.stock.createLocation(id, dto, p.userId, req);
  }

  @Post('stock-adjustments')
  @RequirePermissions('stock.adjust')
  @ApiOperation({ operationId: 'adjustStock' })
  @ApiOkResponse({ type: [StockItemDto] })
  adjust(@Body() dto: AdjustmentDto, @CurrentPrincipal() p: TAuthPrincipal, @Req() req: Request) {
    return this.stock.adjust(dto, p.userId, req);
  }

  @Post('kitchens/:id/stock-lots')
  @RequirePermissions('stock.adjust')
  @ApiOperation({ operationId: 'receiveStockWithoutOrder' })
  @ApiOkResponse({ type: [StockItemDto] })
  receiveLot(
    @Param('id', uuid) id: string,
    @Body() dto: OpeningLotDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.stock.receiveLot(id, dto, p.userId, req);
  }

  // ── Procurement ────────────────────────────────────────────────────────────

  @Post('procurement-plans')
  @RequirePermissions('procurement.approve')
  @ApiOperation({ operationId: 'generateProcurementPlan' })
  @ApiOkResponse({ type: ProcurementPlanDto })
  generate(
    @Body() dto: GenerateProcurementDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.procurement.generate(dto, p.userId, req);
  }

  @Get('kitchens/:id/procurement-plans')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listProcurementPlans' })
  @ApiOkResponse({ type: [ProcurementPlanDto] })
  plans(@Param('id', uuid) id: string) {
    return this.procurement.plans(id);
  }

  @Get('procurement-plans/:id')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getProcurementPlan' })
  @ApiOkResponse({ type: ProcurementPlanDto })
  plan(@Param('id', uuid) id: string) {
    return this.procurement.plan(id);
  }

  @Put('procurement-plans/:id/items/:itemId')
  @RequirePermissions('procurement.approve')
  @ApiOperation({ operationId: 'updateProcurementItem' })
  @ApiOkResponse({ type: ProcurementPlanDto })
  updateItem(
    @Param('id', uuid) id: string,
    @Param('itemId', uuid) itemId: string,
    @Body() dto: UpdateProcurementItemDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.procurement.updateItem(id, itemId, dto, p.userId, req);
  }

  @Post('procurement-plans/:id/approve')
  @HttpCode(200)
  @RequirePermissions('procurement.approve')
  @ApiOperation({ operationId: 'approveProcurementPlan' })
  @ApiOkResponse({ type: ProcurementPlanDto })
  approve(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.procurement.approve(id, p.userId, req);
  }

  @Get('kitchens/:id/purchase-orders')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listPurchaseOrders' })
  @ApiQuery({ name: 'status', required: false })
  @ApiOkResponse({ type: [PurchaseOrderDto] })
  orders(@Param('id', uuid) id: string, @Query('status') status?: string) {
    return this.procurement.orders(id, status && PO_STATUSES.includes(status) ? status : undefined);
  }

  @Get('purchase-orders/:id')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getPurchaseOrder' })
  @ApiOkResponse({ type: PurchaseOrderDto })
  order(@Param('id', uuid) id: string) {
    return this.procurement.order(id);
  }

  @Post('purchase-orders/:id/send')
  @HttpCode(200)
  @RequirePermissions('procurement.approve')
  @ApiOperation({ operationId: 'sendPurchaseOrder' })
  @ApiOkResponse({ type: PurchaseOrderDto })
  send(
    @Param('id', uuid) id: string,
    @Body() dto: SendPurchaseOrderDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.procurement.send(id, dto, p.userId, req);
  }

  @Post('purchase-orders/:id/cancel')
  @HttpCode(200)
  @RequirePermissions('procurement.approve')
  @ApiOperation({ operationId: 'cancelPurchaseOrder' })
  @ApiOkResponse({ type: PurchaseOrderDto })
  cancel(
    @Param('id', uuid) id: string,
    @Body() dto: ReasonDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.procurement.cancel(id, dto.reason, p.userId, req);
  }

  @Post('purchase-orders/:id/receipts')
  @HttpCode(200)
  @RequirePermissions('stock.adjust')
  @ApiOperation({ operationId: 'receivePurchaseOrder' })
  @ApiOkResponse({ type: PurchaseOrderDto })
  receive(
    @Param('id', uuid) id: string,
    @Body() dto: ReceiveGoodsDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.procurement.receive(id, dto, p.userId, req);
  }

  // ── Traceability ───────────────────────────────────────────────────────────

  @Get('kitchens/:id/lots')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'searchLots' })
  @ApiQuery({ name: 'search', required: true })
  @ApiOkResponse({ type: [LotSearchResultDto] })
  searchLots(@Param('id', uuid) id: string, @Query('search') search?: string) {
    return this.trace.search(id, search ?? '');
  }

  @Get('stock-lots/:id/trace')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'traceLot' })
  @ApiOkResponse({ type: LotTraceDto })
  traceLot(@Param('id', uuid) id: string, @CurrentPrincipal() p: TAuthPrincipal) {
    return this.trace.lot(id, p.permissions.has('customers.read'));
  }

  @Get('package-units/:code/trace')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'traceUnit' })
  @ApiOkResponse({ type: UnitTraceDto })
  traceUnit(@Param('code') code: string) {
    return this.trace.unit(code);
  }

  @Post('stock-lots/:id/quarantine')
  @HttpCode(200)
  @RequirePermissions('stock.adjust')
  @ApiOperation({ operationId: 'quarantineLot' })
  @ApiOkResponse({ type: LotTraceDto })
  quarantine(
    @Param('id', uuid) id: string,
    @Body() dto: QuarantineLotDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.trace.quarantine(
      id,
      dto.reason,
      p.userId,
      req,
      p.permissions.has('customers.read'),
    );
  }
}
