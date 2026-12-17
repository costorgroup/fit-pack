import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, Public, RequirePermissions } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import {
  ConsentConfigDto,
  ConsentConfigQueryDto,
  ConsentDraftDto,
  ConsentLookupQueryDto,
  ConsentReceiptDto,
  ConsentRevisionDetailDto,
  ConsentRevisionDto,
  ConsentStatsDto,
  CookieCategoryAdminDto,
  CookieDefinitionAdminDto,
  CookieDefinitionQueryDto,
  CreateCookieCategoryDto,
  PublishConsentDto,
  RecordConsentDto,
  ReorderCookieCategoriesDto,
  SaveCookieCategoryDto,
  SaveCookieDefinitionDto,
} from './dto/cookie-consent.dto.js';
import { CookieConsentService } from './cookie-consent.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

/**
 * Public cookie consent endpoints (ADR 037). No authentication and no cookies: a browser
 * identifies its own decision only by the random consent id it keeps.
 */
@ApiTags('privacy')
@Controller('privacy/cookies')
@Public()
export class PublicCookieConsentController {
  constructor(private readonly consent: CookieConsentService) {}

  @Get('configuration')
  @ApiOperation({ operationId: 'getCookieConsentConfiguration' })
  @ApiOkResponse({ type: ConsentConfigDto })
  configuration(@Query() query: ConsentConfigQueryDto) {
    return this.consent.configuration(query.app);
  }

  @Get('consent')
  @ApiOperation({ operationId: 'getCookieConsent' })
  @ApiOkResponse({ type: ConsentReceiptDto })
  current(@Query() query: ConsentLookupQueryDto) {
    return this.consent.current(query.consentId, query.app);
  }

  @Post('consent')
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @ApiOperation({ operationId: 'recordCookieConsent' })
  @ApiOkResponse({ type: ConsentReceiptDto })
  record(@Body() dto: RecordConsentDto) {
    return this.consent.record(dto);
  }
}

@ApiTags('admin-privacy')
@Controller('admin/privacy/cookies')
@RequirePermissions('legal.manage')
export class AdminCookieConsentController {
  constructor(private readonly consent: CookieConsentService) {}

  @Get('categories')
  @ApiOperation({ operationId: 'listCookieCategories' })
  @ApiOkResponse({ type: [CookieCategoryAdminDto] })
  categories() {
    return this.consent.categories();
  }

  @Post('categories')
  @ApiOperation({ operationId: 'createCookieCategory' })
  @ApiOkResponse({ type: [CookieCategoryAdminDto] })
  createCategory(
    @Body() dto: CreateCookieCategoryDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.consent.createCategory(dto, p.userId, req);
  }

  @Put('categories/order')
  @ApiOperation({ operationId: 'reorderCookieCategories' })
  @ApiOkResponse({ type: [CookieCategoryAdminDto] })
  reorder(
    @Body() dto: ReorderCookieCategoriesDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.consent.reorderCategories(dto.ids, p.userId, req);
  }

  @Put('categories/:id')
  @ApiOperation({ operationId: 'updateCookieCategory' })
  @ApiOkResponse({ type: [CookieCategoryAdminDto] })
  updateCategory(
    @Param('id', uuid) id: string,
    @Body() dto: SaveCookieCategoryDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.consent.updateCategory(id, dto, p.userId, req);
  }

  @Post('categories/:id/archive')
  @ApiOperation({ operationId: 'archiveCookieCategory' })
  @ApiOkResponse({ type: [CookieCategoryAdminDto] })
  archiveCategory(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.consent.setCategoryArchived(id, true, p.userId, req);
  }

  @Post('categories/:id/restore')
  @ApiOperation({ operationId: 'restoreCookieCategory' })
  @ApiOkResponse({ type: [CookieCategoryAdminDto] })
  restoreCategory(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.consent.setCategoryArchived(id, false, p.userId, req);
  }

  @Get('definitions')
  @ApiOperation({ operationId: 'listCookieDefinitions' })
  @ApiOkResponse({ type: [CookieDefinitionAdminDto] })
  definitions(@Query() query: CookieDefinitionQueryDto) {
    return this.consent.definitions(query);
  }

  @Post('definitions')
  @ApiOperation({ operationId: 'createCookieDefinition' })
  @ApiOkResponse({ type: CookieDefinitionAdminDto })
  createDefinition(
    @Body() dto: SaveCookieDefinitionDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.consent.createDefinition(dto, p.userId, req);
  }

  @Put('definitions/:id')
  @ApiOperation({ operationId: 'updateCookieDefinition' })
  @ApiOkResponse({ type: CookieDefinitionAdminDto })
  updateDefinition(
    @Param('id', uuid) id: string,
    @Body() dto: SaveCookieDefinitionDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.consent.updateDefinition(id, dto, p.userId, req);
  }

  @Post('definitions/:id/archive')
  @ApiOperation({ operationId: 'archiveCookieDefinition' })
  @ApiOkResponse({ type: CookieDefinitionAdminDto })
  archiveDefinition(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.consent.setDefinitionArchived(id, true, p.userId, req);
  }

  @Post('definitions/:id/restore')
  @ApiOperation({ operationId: 'restoreCookieDefinition' })
  @ApiOkResponse({ type: CookieDefinitionAdminDto })
  restoreDefinition(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.consent.setDefinitionArchived(id, false, p.userId, req);
  }

  @Get('draft')
  @ApiOperation({ operationId: 'getCookieConsentDraft' })
  @ApiOkResponse({ type: ConsentDraftDto })
  draft() {
    return this.consent.draft();
  }

  @Post('publish')
  @RequirePermissions('legal.publish')
  @ApiOperation({ operationId: 'publishCookieConsent' })
  @ApiOkResponse({ type: ConsentRevisionDetailDto })
  publish(
    @Body() dto: PublishConsentDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.consent.publish(dto, p.userId, req);
  }

  @Get('revisions')
  @ApiOperation({ operationId: 'listCookieConsentRevisions' })
  @ApiOkResponse({ type: [ConsentRevisionDto] })
  revisions() {
    return this.consent.revisions();
  }

  @Get('revisions/:id')
  @ApiOperation({ operationId: 'getCookieConsentRevision' })
  @ApiOkResponse({ type: ConsentRevisionDetailDto })
  revision(@Param('id', uuid) id: string) {
    return this.consent.revision(id);
  }

  @Get('stats')
  @ApiOperation({ operationId: 'getCookieConsentStats' })
  @ApiOkResponse({ type: ConsentStatsDto })
  stats() {
    return this.consent.stats();
  }
}
