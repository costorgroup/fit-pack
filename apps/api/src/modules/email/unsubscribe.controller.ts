import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  Redirect,
  Req,
} from '@nestjs/common';
import {
  ApiExcludeEndpoint,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthRateLimit, Public } from '../../common/auth/auth.decorators.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { readUnsubscribeToken, UNSUBSCRIBE_LABELS } from './unsubscribe.js';

export class UnsubscribeDto {
  @ApiProperty({ example: 'Podsetnik za obnovu paketa' }) label: string;
  @ApiProperty({ description: 'This kind of e-mail is already switched off' }) off: boolean;
}

/**
 * One-click unsubscribe for optional e-mails (ADR 031, RFC 8058). The List-Unsubscribe header
 * points here: Gmail and Yahoo POST to switch the notification off; a browser GET is sent to
 * the app's confirmation page (link scanners must never unsubscribe). Transactional e-mails
 * (orders, payments, sign-in) carry no such header and cannot be switched off.
 */
@ApiTags('email')
@Controller('email')
export class UnsubscribeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  private read(token: unknown) {
    const parsed =
      typeof token === 'string' ? readUnsubscribeToken(this.config.jwt.refreshSecret, token) : null;
    if (!parsed) {
      throw new AppException(
        'TOKEN_INVALID',
        HttpStatus.BAD_REQUEST,
        'Link za odjavu nije ispravan.',
      );
    }
    return parsed;
  }

  @Get('unsubscribe')
  @Public()
  @ApiExcludeEndpoint()
  @Redirect()
  open(@Query('token') token: string) {
    this.read(token);
    return {
      url: `${this.config.webAppUrl}/unsubscribe?token=${encodeURIComponent(token)}`,
      statusCode: 302,
    };
  }

  @Get('unsubscribe/info')
  @Public()
  @ApiOperation({ operationId: 'unsubscribeInfo', summary: 'Which e-mails the link switches off' })
  @ApiOkResponse({ type: UnsubscribeDto })
  async info(@Query('token') token: string): Promise<UnsubscribeDto> {
    const { userId, key } = this.read(token);
    const prefs = await this.prisma.notificationPreference.findUnique({ where: { userId } });
    return { label: UNSUBSCRIBE_LABELS[key], off: prefs ? !prefs[key] : false };
  }

  @Post('unsubscribe')
  @Public()
  @AuthRateLimit()
  @HttpCode(200)
  @ApiOperation({ operationId: 'unsubscribe', summary: 'Switch one kind of optional e-mail off' })
  @ApiOkResponse({ type: UnsubscribeDto })
  async unsubscribe(@Query('token') token: string, @Req() req: Request): Promise<UnsubscribeDto> {
    const { userId, key } = this.read(token);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppException('TOKEN_INVALID', HttpStatus.BAD_REQUEST);
    await this.prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId, [key]: false },
      update: { [key]: false },
    });
    await this.audit.record({
      action: 'privacy.preferences',
      entityType: 'User',
      entityId: userId,
      actorUserId: userId,
      after: { [key]: false, via: 'email-unsubscribe' },
      request: req,
    });
    return { label: UNSUBSCRIBE_LABELS[key], off: true };
  }
}
