import {
  Body,
  Controller,
  Get,
  HttpStatus,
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
import { AppException } from '../../common/exceptions/app.exception.js';
import { isLocalDate } from '../../common/time/local-date.js';
import { AdminGeographyService } from './admin-geography.service.js';
import {
  CityLaunchDto,
  CreateCityDto,
  CreateServiceAreaDto,
  GeographyOverviewDto,
  KitchenLoadDto,
  SaveKitchenDto,
  SaveZoneDto,
  SetKitchenLinksDto,
  SetSafetyStatusDto,
  UpdateCityDto,
  UpdateServiceAreaDto,
} from './dto/admin-geography.dto.js';

const uuid = new ParseUUIDPipe({ version: '4' });

/** Cities, service areas, zones and kitchens — a new city is configuration, not code (ADR 014). */
@ApiTags('admin-geography')
@Controller('admin')
export class AdminGeographyController {
  constructor(private readonly geo: AdminGeographyService) {}

  @Get('geography')
  @RequirePermissions('settings.geography')
  @ApiOperation({ operationId: 'getGeography' })
  @ApiOkResponse({ type: GeographyOverviewDto })
  overview() {
    return this.geo.overview();
  }

  @Post('cities')
  @RequirePermissions('settings.geography')
  @ApiOperation({ operationId: 'createCity' })
  @ApiOkResponse({ type: GeographyOverviewDto })
  createCity(
    @Body() dto: CreateCityDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.geo.createCity(dto, p.userId, req);
  }

  @Put('cities/:id')
  @RequirePermissions('settings.geography')
  @ApiOperation({ operationId: 'updateCity' })
  @ApiOkResponse({ type: GeographyOverviewDto })
  updateCity(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateCityDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.geo.updateCity(id, dto, p.userId, req);
  }

  @Get('cities/:id/launch-checklist')
  @RequirePermissions('settings.geography')
  @ApiOperation({ operationId: 'getCityLaunchChecklist' })
  @ApiOkResponse({ type: CityLaunchDto })
  launch(@Param('id', uuid) id: string) {
    return this.geo.launch(id);
  }

  @Post('geography/service-areas')
  @RequirePermissions('settings.geography')
  @ApiOperation({ operationId: 'createServiceArea' })
  @ApiOkResponse({ type: GeographyOverviewDto })
  createArea(
    @Body() dto: CreateServiceAreaDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.geo.createArea(dto, p.userId, req);
  }

  @Put('geography/service-areas/:id')
  @RequirePermissions('settings.geography')
  @ApiOperation({ operationId: 'updateServiceArea' })
  @ApiOkResponse({ type: GeographyOverviewDto })
  updateArea(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateServiceAreaDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.geo.updateArea(id, dto, p.userId, req);
  }

  @Post('geography/zones')
  @RequirePermissions('settings.geography')
  @ApiOperation({ operationId: 'createDeliveryZone' })
  @ApiOkResponse({ type: GeographyOverviewDto })
  createZone(@Body() dto: SaveZoneDto, @CurrentPrincipal() p: TAuthPrincipal, @Req() req: Request) {
    return this.geo.saveZone(null, dto, p.userId, req);
  }

  @Put('geography/zones/:id')
  @RequirePermissions('settings.geography')
  @ApiOperation({ operationId: 'updateDeliveryZone' })
  @ApiOkResponse({ type: GeographyOverviewDto })
  updateZone(
    @Param('id', uuid) id: string,
    @Body() dto: SaveZoneDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.geo.saveZone(id, dto, p.userId, req);
  }

  @Post('geography/kitchens')
  @RequirePermissions('settings.geography')
  @ApiOperation({ operationId: 'createKitchen' })
  @ApiOkResponse({ type: GeographyOverviewDto })
  createKitchen(
    @Body() dto: SaveKitchenDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.geo.saveKitchen(null, dto, p.userId, req);
  }

  @Put('geography/kitchens/:id')
  @RequirePermissions('settings.geography')
  @ApiOperation({ operationId: 'updateKitchen' })
  @ApiOkResponse({ type: GeographyOverviewDto })
  updateKitchen(
    @Param('id', uuid) id: string,
    @Body() dto: SaveKitchenDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.geo.saveKitchen(id, dto, p.userId, req);
  }

  @Put('geography/kitchens/:id/service-areas')
  @RequirePermissions('settings.geography')
  @ApiOperation({ operationId: 'setKitchenServiceAreas' })
  @ApiOkResponse({ type: GeographyOverviewDto })
  setLinks(
    @Param('id', uuid) id: string,
    @Body() dto: SetKitchenLinksDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.geo.setLinks(id, dto.links, p.userId, req);
  }

  /** Food-safety approval is a separate permission from geography settings. */
  @Put('geography/kitchens/:id/safety-status')
  @RequirePermissions('allergens.review')
  @ApiOperation({ operationId: 'setKitchenSafetyStatus' })
  @ApiOkResponse({ type: GeographyOverviewDto })
  setSafety(
    @Param('id', uuid) id: string,
    @Body() dto: SetSafetyStatusDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.geo.setSafetyStatus(id, dto, p.userId, req);
  }

  @Get('kitchen-load')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getKitchenLoad' })
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'days', required: false })
  @ApiOkResponse({ type: [KitchenLoadDto] })
  load(@Query('from') from?: string, @Query('days') days?: string) {
    const n = days === undefined ? 14 : Number(days);
    if (!from || !isLocalDate(from) || !Number.isInteger(n) || n < 1 || n > 62) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        from: ['Unesite datum (YYYY-MM-DD) i 1–62 dana.'],
      });
    }
    return this.geo.load(from, n);
  }
}
