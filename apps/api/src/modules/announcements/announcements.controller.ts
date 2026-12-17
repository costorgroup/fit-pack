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
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, RequirePermissions } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { AnnouncementsService } from './announcements.service.js';
import {
  ActiveBannerDto,
  AnnouncementDto,
  AudienceCountDto,
  AudienceQueryDto,
  PublishAnnouncementDto,
  SaveAnnouncementDto,
} from './dto/announcement.dto.js';

const uuid = new ParseUUIDPipe({ version: '4' });

/** Banners for the signed-in person, customer or staff (ADR 035). */
@ApiTags('announcements')
@Controller('me')
export class MyAnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get('announcements')
  @ApiOperation({ operationId: 'listMyBanners', summary: 'Announcement banners to show now' })
  @ApiOkResponse({ type: [ActiveBannerDto] })
  banners(@CurrentPrincipal() p: TAuthPrincipal) {
    return this.announcements.activeBanners(p);
  }
}

/** Staff: announcements for everyone (ADR 035). */
@ApiTags('announcements')
@Controller('admin/announcements')
export class AdminAnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  @RequirePermissions('announcements.send')
  @ApiOperation({ operationId: 'listAnnouncements' })
  @ApiOkResponse({ type: [AnnouncementDto] })
  list() {
    return this.announcements.list();
  }

  @Get('audience')
  @RequirePermissions('announcements.send')
  @ApiOperation({ operationId: 'countAnnouncementAudience', summary: 'How many it would reach' })
  @ApiOkResponse({ type: AudienceCountDto })
  async audience(@Query() q: AudienceQueryDto) {
    return { count: await this.announcements.count(q.audience, q.cityId ?? null) };
  }

  @Post()
  @RequirePermissions('announcements.send')
  @ApiOperation({ operationId: 'createAnnouncement', summary: 'Save a draft' })
  @ApiOkResponse({ type: AnnouncementDto })
  create(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: SaveAnnouncementDto,
    @Req() req: Request,
  ) {
    return this.announcements.create(p.userId, dto, req);
  }

  @Put(':id')
  @RequirePermissions('announcements.send')
  @ApiOperation({ operationId: 'updateAnnouncement' })
  @ApiOkResponse({ type: AnnouncementDto })
  update(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Body() dto: SaveAnnouncementDto,
    @Req() req: Request,
  ) {
    return this.announcements.update(p.userId, id, dto, req);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermissions('announcements.send')
  @ApiOperation({ operationId: 'deleteAnnouncement', summary: 'Drafts only' })
  @ApiNoContentResponse()
  remove(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Req() req: Request,
  ) {
    return this.announcements.remove(p.userId, id, req);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @RequirePermissions('announcements.send')
  @ApiOperation({ operationId: 'publishAnnouncement', summary: 'Send now or schedule' })
  @ApiOkResponse({ type: AnnouncementDto })
  publish(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Body() dto: PublishAnnouncementDto,
    @Req() req: Request,
  ) {
    return this.announcements.publish(p.userId, id, dto.sendAt, req);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @RequirePermissions('announcements.send')
  @ApiOperation({
    operationId: 'cancelAnnouncement',
    summary: 'Stop a scheduled one or end a banner',
  })
  @ApiOkResponse({ type: AnnouncementDto })
  cancel(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Req() req: Request,
  ) {
    return this.announcements.cancel(p.userId, id, req);
  }
}
