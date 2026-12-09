import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import { AppException } from '../../common/exceptions/app.exception.js';
import { isLocalDate, type TLocalDate } from '../../common/time/local-date.js';
import { ReasonDto } from '../admin/dto/admin.dto.js';
import {
  BatchDto,
  CompleteBatchDto,
  CreateProductionPlanDto,
  LabelDto,
  ManifestDto,
  ProductionPlanDto,
  ProductionPreviewDto,
  QualityCheckInputDto,
  ScanDto,
} from './dto/kitchen.dto.js';
import { PackingService } from './packing.service.js';
import { ProductionService } from './production.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

export const dateParam = (value: string | undefined): TLocalDate => {
  if (!value || !isLocalDate(value)) {
    throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
      date: ['Neispravan datum (YYYY-MM-DD).'],
    });
  }
  return value;
};

@ApiTags('admin-production')
@Controller('admin')
export class ProductionController {
  constructor(
    private readonly production: ProductionService,
    private readonly packing: PackingService,
  ) {}

  @Get('kitchens/:id/production/preview')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'previewProduction' })
  @ApiQuery({ name: 'date', required: true })
  @ApiOkResponse({ type: ProductionPreviewDto })
  preview(@Param('id', uuid) id: string, @Query('date') date?: string) {
    return this.production.preview(id, dateParam(date));
  }

  @Post('production-plans')
  @RequirePermissions('production.lock')
  @ApiOperation({ operationId: 'lockProductionPlan' })
  @ApiOkResponse({ type: ProductionPlanDto })
  lock(
    @Body() dto: CreateProductionPlanDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.production.lock(dto.kitchenId, dateParam(dto.date), p.userId, req);
  }

  @Get('production-plans/:id')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getProductionPlan' })
  @ApiOkResponse({ type: ProductionPlanDto })
  plan(@Param('id', uuid) id: string) {
    return this.production.planById(id);
  }

  @Get('production-batches/:id')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getProductionBatch' })
  @ApiOkResponse({ type: BatchDto })
  batch(@Param('id', uuid) id: string) {
    return this.production.batch(id);
  }

  @Post('production-batches/:id/reserve')
  @HttpCode(200)
  @RequirePermissions('production.lock')
  @ApiOperation({ operationId: 'reserveBatchStock' })
  @ApiOkResponse({ type: BatchDto })
  reserve(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.production.reserve(id, p.userId, req);
  }

  @Post('production-batches/:id/start')
  @HttpCode(200)
  @RequirePermissions('production.release')
  @ApiOperation({ operationId: 'startBatch' })
  @ApiOkResponse({ type: BatchDto })
  start(@Param('id', uuid) id: string, @CurrentPrincipal() p: TAuthPrincipal, @Req() req: Request) {
    return this.production.start(id, p.userId, req);
  }

  @Post('production-batches/:id/complete')
  @HttpCode(200)
  @RequirePermissions('production.release')
  @ApiOperation({ operationId: 'completeBatch' })
  @ApiOkResponse({ type: BatchDto })
  complete(
    @Param('id', uuid) id: string,
    @Body() dto: CompleteBatchDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.production.complete(id, dto, p.userId, req);
  }

  @Post('production-batches/:id/checks')
  @HttpCode(200)
  @RequirePermissions('production.release')
  @ApiOperation({ operationId: 'recordQualityCheck' })
  @ApiOkResponse({ type: BatchDto })
  check(
    @Param('id', uuid) id: string,
    @Body() dto: QualityCheckInputDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.production.recordCheck(id, dto, p.userId, req);
  }

  @Post('production-batches/:id/approve')
  @HttpCode(200)
  @RequirePermissions('production.release')
  @ApiOperation({ operationId: 'approveBatch' })
  @ApiOkResponse({ type: BatchDto })
  approve(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.production.approve(id, p.userId, req);
  }

  @Post('production-batches/:id/reject')
  @HttpCode(200)
  @RequirePermissions('production.release')
  @ApiOperation({ operationId: 'rejectBatch' })
  @ApiOkResponse({ type: BatchDto })
  reject(
    @Param('id', uuid) id: string,
    @Body() dto: ReasonDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.production.reject(id, dto.reason, p.userId, req);
  }

  @Post('production-batches/:id/pack')
  @HttpCode(200)
  @RequirePermissions('packing.verify')
  @ApiOperation({ operationId: 'packBatch' })
  @ApiOkResponse({ type: BatchDto })
  pack(@Param('id', uuid) id: string, @CurrentPrincipal() p: TAuthPrincipal, @Req() req: Request) {
    return this.production.pack(id, p.userId, req);
  }

  // ── Packing ────────────────────────────────────────────────────────────────

  @Get('kitchens/:id/manifests')
  @RequirePermissions('packing.verify')
  @ApiOperation({ operationId: 'listManifests' })
  @ApiQuery({ name: 'date', required: true })
  @ApiOkResponse({ type: [ManifestDto] })
  manifests(@Param('id', uuid) id: string, @Query('date') date?: string) {
    return this.packing.manifests(id, dateParam(date));
  }

  @Get('manifests/:id')
  @RequirePermissions('packing.verify')
  @ApiOperation({ operationId: 'getManifest' })
  @ApiOkResponse({ type: ManifestDto })
  manifest(@Param('id', uuid) id: string) {
    return this.packing.manifest(id);
  }

  @Post('manifests/:id/scan')
  @HttpCode(200)
  @RequirePermissions('packing.verify')
  @ApiOperation({ operationId: 'scanPackageUnit' })
  @ApiOkResponse({ type: ManifestDto })
  scan(
    @Param('id', uuid) id: string,
    @Body() dto: ScanDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.packing.scan(id, dto.code, p.userId, req);
  }

  @Get('manifests/:id/labels')
  @RequirePermissions('packing.verify')
  @ApiOperation({ operationId: 'getManifestLabels' })
  @ApiOkResponse({ type: [LabelDto] })
  labels(@Param('id', uuid) id: string) {
    return this.packing.labels(id);
  }
}
