import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProduces, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  AllowWithoutLegalAcceptance,
  CurrentPrincipal,
  RequirePermissions,
} from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import {
  AdminPrivacyRequestDto,
  DecidePrivacyRequestDto,
  DeletionRequestInputDto,
  NotificationPreferencesDto,
  PrivacyRequestDto,
} from './privacy.dto.js';
import { PrivacyService } from './privacy.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('me')
@Controller('me')
@AllowWithoutLegalAcceptance()
export class MyPrivacyController {
  constructor(private readonly privacy: PrivacyService) {}

  @Get('notification-preferences')
  @ApiOperation({ operationId: 'getNotificationPreferences' })
  @ApiOkResponse({ type: NotificationPreferencesDto })
  prefs(@CurrentPrincipal() p: TAuthPrincipal) {
    return this.privacy.preferences(p.userId);
  }

  @Put('notification-preferences')
  @ApiOperation({ operationId: 'updateNotificationPreferences' })
  @ApiOkResponse({ type: NotificationPreferencesDto })
  setPrefs(
    @Body() dto: NotificationPreferencesDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.privacy.setPreferences(p.userId, dto, req);
  }

  @Get('data-export')
  @ApiOperation({ operationId: 'exportMyData' })
  @ApiProduces('application/json')
  async export(@CurrentPrincipal() p: TAuthPrincipal, @Res() res: Response) {
    const data = await this.privacy.export(p.userId);
    res.setHeader('Content-Disposition', 'attachment; filename="fitpack-moji-podaci.json"');
    res.setHeader('Cache-Control', 'no-store');
    res.json(data);
  }

  @Get('privacy-requests')
  @ApiOperation({ operationId: 'myPrivacyRequests' })
  @ApiOkResponse({ type: [PrivacyRequestDto] })
  mine(@CurrentPrincipal() p: TAuthPrincipal) {
    return this.privacy.myRequests(p.userId);
  }

  @Post('deletion-request')
  @ApiOperation({ operationId: 'requestAccountDeletion' })
  @ApiOkResponse({ type: PrivacyRequestDto })
  request(
    @Body() dto: DeletionRequestInputDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.privacy.requestDeletion(p.userId, dto.message, req);
  }
}

@ApiTags('admin-privacy')
@Controller('admin/privacy-requests')
export class AdminPrivacyController {
  constructor(private readonly privacy: PrivacyService) {}

  @Get()
  @RequirePermissions('customers.read')
  @ApiOperation({ operationId: 'listPrivacyRequests' })
  @ApiQuery({ name: 'status', required: false, enum: ['PENDING', 'COMPLETED', 'REJECTED'] })
  @ApiOkResponse({ type: [AdminPrivacyRequestDto] })
  list(@Query('status') status?: string) {
    return this.privacy.adminList(
      status === 'PENDING' || status === 'COMPLETED' || status === 'REJECTED' ? status : undefined,
    );
  }

  @Post(':id/complete')
  @RequirePermissions('customers.write')
  @ApiOperation({ operationId: 'completePrivacyRequest' })
  @ApiOkResponse({ type: [AdminPrivacyRequestDto] })
  complete(
    @Param('id', uuid) id: string,
    @Body() dto: DecidePrivacyRequestDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.privacy.complete(id, dto.note, p.userId, req);
  }

  @Post(':id/reject')
  @RequirePermissions('customers.write')
  @ApiOperation({ operationId: 'rejectPrivacyRequest' })
  @ApiOkResponse({ type: [AdminPrivacyRequestDto] })
  reject(
    @Param('id', uuid) id: string,
    @Body() dto: DecidePrivacyRequestDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.privacy.reject(id, dto.note, p.userId, req);
  }
}
