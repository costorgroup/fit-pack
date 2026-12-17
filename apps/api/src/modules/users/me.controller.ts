import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AllowWithoutLegalAcceptance,
  CurrentPrincipal,
} from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { MeDto, SessionDto, UpdateMeDto } from './dto/me.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('me')
@Controller('me')
@AllowWithoutLegalAcceptance()
export class MeController {
  constructor(
    private readonly users: UsersService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({ operationId: 'getMe' })
  @ApiOkResponse({ type: MeDto })
  getMe(@CurrentPrincipal() principal: TAuthPrincipal): Promise<MeDto> {
    return this.users.getMe(principal.userId, principal.audience);
  }

  @Patch()
  @ApiOperation({ operationId: 'updateMe' })
  @ApiOkResponse({ type: MeDto })
  updateMe(
    @CurrentPrincipal() principal: TAuthPrincipal,
    @Body() dto: UpdateMeDto,
  ): Promise<MeDto> {
    return this.users.updateMe(principal, dto);
  }

  @Get('sessions')
  @ApiOperation({ operationId: 'listMySessions' })
  @ApiOkResponse({ type: [SessionDto] })
  listSessions(@CurrentPrincipal() principal: TAuthPrincipal): Promise<SessionDto[]> {
    return this.users.listSessions(principal);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(204)
  @ApiOperation({ operationId: 'revokeMySession' })
  @ApiNoContentResponse()
  async revokeSession(
    @CurrentPrincipal() principal: TAuthPrincipal,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
  ): Promise<void> {
    // Scoped to the caller: another user's session id is simply not found.
    const result = await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId: principal.userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'USER_REVOKED' },
    });
    if (result.count > 0) {
      await this.audit.record({
        action: 'session.revoked',
        entityType: 'UserSession',
        entityId: sessionId,
        actorUserId: principal.userId,
      });
    }
  }
}
