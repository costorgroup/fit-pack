import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, RequirePermissions } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { ReasonDto } from '../admin/dto/admin.dto.js';
import { DeliverySettingsService } from './delivery-settings.service.js';
import {
  CostAssumptionDto,
  CreateCostAssumptionDto,
  CreatePriceBookDto,
  DeliverySettingsDto,
  DurationDto,
  MarginDto,
  PackageDto,
  FillPricesDto,
  PackagePriceInputDto,
  PriceBookDetailDto,
  PriceBookSummaryDto,
  PromotionDto,
  PublishPriceBookDto,
  SaveDurationDto,
  SaveModeSettingDto,
  SavePackageDto,
  SavePeriodDto,
  SavePromotionDto,
  SaveWindowDto,
  ServiceAreaDto,
  SetZoneSurchargeDto,
  UpdatePriceBookDto,
} from './dto/pricing.dto.js';
import { MODE_ORDER } from './labels.js';
import { PriceBooksService } from './price-books.service.js';
import { PricingAdminService } from './pricing-admin.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });
const modePipe = new ParseEnumPipe(Object.fromEntries(MODE_ORDER.map((m) => [m, m])));

@ApiTags('admin-pricing')
@Controller('admin')
export class PricingAdminController {
  constructor(
    private readonly admin: PricingAdminService,
    private readonly books: PriceBooksService,
    private readonly delivery: DeliverySettingsService,
  ) {}

  // ── Packages and durations ──────────────────────────────────────────────────

  @Get('packages')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listPackages' })
  @ApiOkResponse({ type: [PackageDto] })
  packages() {
    return this.admin.packages();
  }

  @Post('packages')
  @RequirePermissions('pricing.write')
  @ApiOperation({ operationId: 'createPackage' })
  @ApiOkResponse({ type: [PackageDto] })
  createPackage(
    @Body() dto: SavePackageDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.admin.savePackage(null, dto, p.userId, req);
  }

  @Put('packages/:id')
  @RequirePermissions('pricing.write')
  @ApiOperation({ operationId: 'updatePackage' })
  @ApiOkResponse({ type: [PackageDto] })
  updatePackage(
    @Param('id', uuid) id: string,
    @Body() dto: SavePackageDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.admin.savePackage(id, dto, p.userId, req);
  }

  @Get('durations')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listDurations' })
  @ApiOkResponse({ type: [DurationDto] })
  durations() {
    return this.admin.durations();
  }

  @Post('durations')
  @RequirePermissions('pricing.write')
  @ApiOperation({ operationId: 'createDuration' })
  @ApiOkResponse({ type: [DurationDto] })
  createDuration(
    @Body() dto: SaveDurationDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.admin.saveDuration(null, dto, p.userId, req);
  }

  @Put('durations/:id')
  @RequirePermissions('pricing.write')
  @ApiOperation({ operationId: 'updateDuration' })
  @ApiOkResponse({ type: [DurationDto] })
  updateDuration(
    @Param('id', uuid) id: string,
    @Body() dto: SaveDurationDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.admin.saveDuration(id, dto, p.userId, req);
  }

  // ── Promotions ──────────────────────────────────────────────────────────────

  @Get('promotions')
  @RequirePermissions('promotions.write')
  @ApiOperation({ operationId: 'listPromotions' })
  @ApiOkResponse({ type: [PromotionDto] })
  promotions() {
    return this.admin.promotions();
  }

  @Post('promotions')
  @RequirePermissions('promotions.write')
  @ApiOperation({ operationId: 'createPromotion' })
  @ApiOkResponse({ type: [PromotionDto] })
  createPromotion(
    @Body() dto: SavePromotionDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.admin.savePromotion(null, dto, p.userId, req);
  }

  @Put('promotions/:id')
  @RequirePermissions('promotions.write')
  @ApiOperation({ operationId: 'updatePromotion' })
  @ApiOkResponse({ type: [PromotionDto] })
  updatePromotion(
    @Param('id', uuid) id: string,
    @Body() dto: SavePromotionDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.admin.savePromotion(id, dto, p.userId, req);
  }

  // ── Cost assumptions ────────────────────────────────────────────────────────

  @Get('kitchens/:id/cost-assumptions')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listCostAssumptions' })
  @ApiOkResponse({ type: [CostAssumptionDto] })
  costAssumptions(@Param('id', uuid) id: string) {
    return this.admin.costAssumptions(id);
  }

  @Post('kitchens/:id/cost-assumptions')
  @RequirePermissions('pricing.write')
  @ApiOperation({ operationId: 'addCostAssumptions' })
  @ApiOkResponse({ type: [CostAssumptionDto] })
  addCostAssumptions(
    @Param('id', uuid) id: string,
    @Body() dto: CreateCostAssumptionDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.admin.addCostAssumptions(id, dto, p.userId, req);
  }

  // ── Price books ─────────────────────────────────────────────────────────────

  @Get('price-books')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listPriceBooks' })
  @ApiOkResponse({ type: [PriceBookSummaryDto] })
  listBooks() {
    return this.books.list();
  }

  @Post('price-books')
  @RequirePermissions('pricing.write')
  @ApiOperation({ operationId: 'createPriceBook' })
  @ApiOkResponse({ type: PriceBookDetailDto })
  createBook(
    @Body() dto: CreatePriceBookDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.books.create(dto, p.userId, req);
  }

  @Get('price-books/:id')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getPriceBook' })
  @ApiOkResponse({ type: PriceBookDetailDto })
  getBook(@Param('id', uuid) id: string) {
    return this.books.get(id);
  }

  @Patch('price-books/:id')
  @RequirePermissions('pricing.write')
  @ApiOperation({ operationId: 'updatePriceBook' })
  @ApiOkResponse({ type: PriceBookDetailDto })
  updateBook(
    @Param('id', uuid) id: string,
    @Body() dto: UpdatePriceBookDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.books.update(id, dto, p.userId, req);
  }

  @Put('price-books/:id/prices')
  @RequirePermissions('pricing.write')
  @ApiOperation({ operationId: 'setPackagePrice' })
  @ApiOkResponse({ type: PriceBookDetailDto })
  setPrice(
    @Param('id', uuid) id: string,
    @Body() dto: PackagePriceInputDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.books.upsertPrice(id, dto, p.userId, req);
  }

  @Post('price-books/:id/fill')
  @RequirePermissions('pricing.write')
  @HttpCode(200)
  @ApiOperation({ operationId: 'fillPriceBook', summary: 'Prices from costs and a target margin' })
  @ApiOkResponse({ type: PriceBookDetailDto })
  fill(
    @Param('id', uuid) id: string,
    @Body() dto: FillPricesDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.books.fill(id, dto, p.userId, req);
  }

  @Post('price-books/:id/preview')
  @RequirePermissions('catalog.read')
  @HttpCode(200)
  @ApiOperation({ operationId: 'previewPackagePrice', summary: 'Margin of a price before saving' })
  @ApiOkResponse({ type: MarginDto })
  preview(@Param('id', uuid) id: string, @Body() dto: PackagePriceInputDto) {
    return this.books.preview(id, dto);
  }

  @Delete('package-prices/:id')
  @RequirePermissions('pricing.write')
  @ApiOperation({ operationId: 'removePackagePrice' })
  @ApiOkResponse({ type: PriceBookDetailDto })
  removePrice(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.books.removePrice(id, p.userId, req);
  }

  @Put('price-books/:id/surcharges/:zoneId')
  @RequirePermissions('pricing.write')
  @ApiOperation({ operationId: 'setZoneSurcharge' })
  @ApiOkResponse({ type: PriceBookDetailDto })
  setSurcharge(
    @Param('id', uuid) id: string,
    @Param('zoneId', uuid) zoneId: string,
    @Body() dto: SetZoneSurchargeDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.books.setSurcharge(id, zoneId, dto.amountPerDrop, p.userId, req);
  }

  @Post('price-books/:id/publish')
  @RequirePermissions('pricing.publish')
  @HttpCode(200)
  @ApiOperation({ operationId: 'publishPriceBook' })
  @ApiOkResponse({ type: PriceBookDetailDto })
  publish(
    @Param('id', uuid) id: string,
    @Body() dto: PublishPriceBookDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.books.publish(id, dto, p, req);
  }

  @Post('price-books/:id/archive')
  @RequirePermissions('pricing.write')
  @HttpCode(200)
  @ApiOperation({ operationId: 'archivePriceBook' })
  @ApiOkResponse({ type: PriceBookDetailDto })
  archive(
    @Param('id', uuid) id: string,
    @Body() dto: ReasonDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.books.archive(id, dto.reason, p.userId, req);
  }

  // ── Delivery settings ───────────────────────────────────────────────────────

  @Get('service-areas')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listServiceAreas' })
  @ApiOkResponse({ type: [ServiceAreaDto] })
  serviceAreas() {
    return this.delivery.serviceAreas();
  }

  @Get('service-areas/:id/delivery-settings')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getDeliverySettings' })
  @ApiOkResponse({ type: DeliverySettingsDto })
  deliverySettings(@Param('id', uuid) id: string) {
    return this.delivery.get(id);
  }

  @Put('service-areas/:id/delivery-modes/:mode')
  @RequirePermissions('delivery.settings')
  @ApiOperation({ operationId: 'saveDeliveryMode' })
  @ApiOkResponse({ type: DeliverySettingsDto })
  saveMode(
    @Param('id', uuid) id: string,
    @Param('mode', modePipe) mode: (typeof MODE_ORDER)[number],
    @Body() dto: SaveModeSettingDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.delivery.saveMode(id, mode, dto, p.userId, req);
  }

  @Post('service-areas/:id/delivery-periods')
  @RequirePermissions('delivery.settings')
  @ApiOperation({ operationId: 'createDeliveryPeriod' })
  @ApiOkResponse({ type: DeliverySettingsDto })
  createPeriod(
    @Param('id', uuid) id: string,
    @Body() dto: SavePeriodDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.delivery.savePeriod(id, null, dto, p.userId, req);
  }

  @Put('service-areas/:id/delivery-periods/:periodId')
  @RequirePermissions('delivery.settings')
  @ApiOperation({ operationId: 'updateDeliveryPeriod' })
  @ApiOkResponse({ type: DeliverySettingsDto })
  updatePeriod(
    @Param('id', uuid) id: string,
    @Param('periodId', uuid) periodId: string,
    @Body() dto: SavePeriodDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.delivery.savePeriod(id, periodId, dto, p.userId, req);
  }

  @Post('delivery-windows')
  @RequirePermissions('delivery.settings')
  @ApiOperation({ operationId: 'createDeliveryWindow' })
  @ApiOkResponse({ type: DeliverySettingsDto })
  createWindow(
    @Body() dto: SaveWindowDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.delivery.saveWindow(null, dto, p.userId, req);
  }

  @Put('delivery-windows/:id')
  @RequirePermissions('delivery.settings')
  @ApiOperation({ operationId: 'updateDeliveryWindow' })
  @ApiOkResponse({ type: DeliverySettingsDto })
  updateWindow(
    @Param('id', uuid) id: string,
    @Body() dto: SaveWindowDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.delivery.saveWindow(id, dto, p.userId, req);
  }
}
