import { Body, Controller, Get, Header, HttpStatus, Post, Put, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  AllowWithoutLegalAcceptance,
  CurrentPrincipal,
  Public,
} from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import {
  DevPushMessageDto,
  PushDeviceDto,
  PushTokenDto,
  RegisterPushDeviceDto,
} from './dto/push.dto.js';
import { PushService } from './push.service.js';

const customer = (p: TAuthPrincipal) => {
  if (p.audience !== 'CUSTOMER') throw new AppException('FORBIDDEN', HttpStatus.FORBIDDEN);
  // Always the signed-in account: phones belong to the owner, never to a household member.
  return p.actingUserId ?? p.userId;
};

/** Phones of the signed-in customer that receive notifications (ADR 021). */
@ApiTags('notifications')
@Controller('me/push-devices')
@AllowWithoutLegalAcceptance()
export class PushController {
  constructor(private readonly push: PushService) {}

  @Get()
  @ApiOperation({ operationId: 'listPushDevices' })
  @ApiOkResponse({ type: [PushDeviceDto] })
  list(@CurrentPrincipal() p: TAuthPrincipal): Promise<PushDeviceDto[]> {
    return this.push.list(customer(p));
  }

  @Put()
  @ApiOperation({ operationId: 'registerPushDevice', summary: 'This phone allowed notifications' })
  @ApiOkResponse({ type: [PushDeviceDto] })
  register(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: RegisterPushDeviceDto,
  ): Promise<PushDeviceDto[]> {
    return this.push.register(customer(p), dto);
  }

  @Post('unregister')
  @ApiOperation({
    operationId: 'unregisterPushDevice',
    summary: 'Stop notifications on this phone',
  })
  @ApiOkResponse({ type: [PushDeviceDto] })
  unregister(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: PushTokenDto,
  ): Promise<PushDeviceDto[]> {
    return this.push.unregister(customer(p), dto.token);
  }
}

/**
 * Development push inbox: registered only outside production with PUSH_PROVIDER=development.
 * Lists what would have been sent to phones.
 */
@ApiTags('development')
@Controller('dev/push-inbox')
export class DevPushInboxController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Public()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'listDevPushInbox',
    summary: 'Recent push messages (development only)',
  })
  @ApiQuery({ name: 'email', required: false, description: 'Recipient account e-mail' })
  @ApiOkResponse({ type: [DevPushMessageDto] })
  async list(@Query('email') email?: string): Promise<DevPushMessageDto[]> {
    const rows = await this.prisma.pushOutbox.findMany({
      where: email ? { user: { email: email.trim().toLowerCase() } } : {},
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { user: { select: { email: true } }, device: { select: { platform: true } } },
    });
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      to: r.user.email,
      platform: r.device.platform,
      template: r.template,
      title: r.title,
      body: r.body,
      data: (r.data as Record<string, unknown> | null) ?? null,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    }));
  }
}
