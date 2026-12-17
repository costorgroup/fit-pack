import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  AllowWithoutLegalAcceptance,
  CurrentPrincipal,
  Public,
  RequirePermissions,
} from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { getClient } from '../../common/http/client-context.js';
import { clientTypeFor } from '../auth/auth.service.js';
import {
  AcceptLegalDto,
  AdminLegalVersionDto,
  CreateLegalDraftDto,
  LegalDocumentDto,
  LegalDocumentSummaryDto,
  LegalReviewDto,
  LegalStatsDto,
  LegalStatusDto,
  LegalVersionQueryDto,
  PublishLegalDto,
  SaveLegalDraftDto,
} from './dto/legal.dto.js';
import { LegalAdminService } from './legal-admin.service.js';
import { LEGAL_TYPES, type TLegalType } from './legal-rules.js';
import { LegalService } from './legal.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

const parseType = (value: string): TLegalType => {
  if (!(LEGAL_TYPES as readonly string[]).includes(value)) {
    throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
  }
  return value as TLegalType;
};

/** Published legal documents: readable by anyone, without an account or optional cookies. */
@ApiTags('legal')
@Controller('legal/documents')
@Public()
export class PublicLegalController {
  constructor(private readonly legal: LegalService) {}

  @Get()
  @ApiOperation({ operationId: 'listActiveLegalDocuments' })
  @ApiOkResponse({ type: [LegalDocumentDto] })
  active() {
    return this.legal.activeDocuments();
  }

  @Get('versions/:id')
  @ApiOperation({ operationId: 'getLegalDocumentVersion' })
  @ApiOkResponse({ type: LegalDocumentDto })
  version(@Param('id', uuid) id: string) {
    return this.legal.publishedVersion(id);
  }

  @Get(':type')
  @ApiOperation({ operationId: 'getActiveLegalDocument' })
  @ApiParam({ name: 'type', enum: LEGAL_TYPES })
  @ApiOkResponse({ type: LegalDocumentDto })
  one(@Param('type') type: string) {
    return this.legal.activeDocument(parseType(type));
  }

  @Get(':type/versions')
  @ApiOperation({ operationId: 'listLegalDocumentVersions' })
  @ApiParam({ name: 'type', enum: LEGAL_TYPES })
  @ApiOkResponse({ type: [LegalDocumentSummaryDto] })
  versions(@Param('type') type: string) {
    return this.legal.publishedVersions(parseType(type));
  }
}

/** The signed-in customer's outstanding confirmations (reachable while restricted). */
@ApiTags('legal')
@Controller('legal')
@AllowWithoutLegalAcceptance()
export class MyLegalController {
  constructor(private readonly legal: LegalService) {}

  @Get('status')
  @ApiOperation({ operationId: 'getLegalStatus' })
  @ApiOkResponse({ type: LegalStatusDto })
  status(@CurrentPrincipal() p: TAuthPrincipal) {
    // Staff sessions are never gated by customer documents.
    if (p.audience === 'STAFF') return { allowed: true, outstanding: [] };
    return this.legal.status(p.actingUserId ?? p.userId);
  }

  @Post('acceptances')
  @ApiOperation({ operationId: 'acceptLegalDocuments' })
  @ApiOkResponse({ type: LegalStatusDto })
  accept(@Body() dto: AcceptLegalDto, @CurrentPrincipal() p: TAuthPrincipal, @Req() req: Request) {
    if (p.audience === 'STAFF') throw new AppException('FORBIDDEN', HttpStatus.FORBIDDEN);
    return this.legal.accept(p.actingUserId ?? p.userId, dto.items, clientTypeFor(getClient(req)));
  }
}

@ApiTags('admin-legal')
@Controller('admin/legal')
@RequirePermissions('legal.manage')
export class AdminLegalController {
  constructor(private readonly admin: LegalAdminService) {}

  @Get('documents')
  @ApiOperation({ operationId: 'listLegalVersionsAdmin' })
  @ApiOkResponse({ type: [AdminLegalVersionDto] })
  list(@Query() query: LegalVersionQueryDto) {
    return this.admin.list(query.type, query.status);
  }

  @Get('documents/stats')
  @ApiOperation({ operationId: 'getLegalStats' })
  @ApiOkResponse({ type: [LegalStatsDto] })
  stats() {
    return this.admin.stats();
  }

  @Get('documents/:id')
  @ApiOperation({ operationId: 'getLegalVersionAdmin' })
  @ApiOkResponse({ type: AdminLegalVersionDto })
  get(@Param('id', uuid) id: string) {
    return this.admin.get(id);
  }

  @Post('documents')
  @ApiOperation({ operationId: 'createLegalDraft' })
  @ApiOkResponse({ type: AdminLegalVersionDto })
  create(
    @Body() dto: CreateLegalDraftDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.admin.create(dto, p.userId, req);
  }

  @Put('documents/:id')
  @ApiOperation({ operationId: 'updateLegalDraft' })
  @ApiOkResponse({ type: AdminLegalVersionDto })
  update(
    @Param('id', uuid) id: string,
    @Body() dto: SaveLegalDraftDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.admin.update(id, dto, p.userId, req);
  }

  @Delete('documents/:id')
  @ApiOperation({ operationId: 'discardLegalDraft' })
  @ApiOkResponse({ type: AdminLegalVersionDto })
  discard(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.admin.discard(id, p.userId, req);
  }

  @Post('documents/:id/legal-review')
  @ApiOperation({ operationId: 'recordLegalVersionReview' })
  @ApiOkResponse({ type: AdminLegalVersionDto })
  review(
    @Param('id', uuid) id: string,
    @Body() dto: LegalReviewDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.admin.review(id, dto.reviewer, p.userId, req);
  }

  @Post('documents/:id/publish')
  @RequirePermissions('legal.publish')
  @ApiOperation({ operationId: 'publishLegalVersion' })
  @ApiOkResponse({ type: AdminLegalVersionDto })
  publish(
    @Param('id', uuid) id: string,
    @Body() dto: PublishLegalDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.admin.publish(id, dto.expectedActiveId, p.userId, req);
  }
}
