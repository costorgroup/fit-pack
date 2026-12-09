import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  AllowWithoutMfa,
  CurrentPrincipal,
  StaffOnly,
} from '../../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../../common/auth/principal.js';
import { MfaCodeDto, MfaRecoveryCodesDto, MfaSetupDto, MfaStatusDto } from './mfa.dto.js';
import { MfaService } from './mfa.service.js';

/** Staff two-factor sign-in management (reachable before enrollment when it is required). */
@ApiTags('auth')
@Controller('me/mfa')
@StaffOnly()
@AllowWithoutMfa()
export class MfaController {
  constructor(private readonly mfa: MfaService) {}

  @Get()
  @ApiOperation({ operationId: 'mfaStatus' })
  @ApiOkResponse({ type: MfaStatusDto })
  status(@CurrentPrincipal() p: TAuthPrincipal) {
    return this.mfa.status(p.userId);
  }

  @Post('setup')
  @HttpCode(200)
  @ApiOperation({ operationId: 'mfaSetup' })
  @ApiOkResponse({ type: MfaSetupDto })
  setup(@CurrentPrincipal() p: TAuthPrincipal) {
    return this.mfa.setup(p.userId);
  }

  @Post('confirm')
  @HttpCode(200)
  @ApiOperation({ operationId: 'mfaConfirm' })
  @ApiOkResponse({ type: MfaRecoveryCodesDto })
  confirm(@Body() dto: MfaCodeDto, @CurrentPrincipal() p: TAuthPrincipal, @Req() req: Request) {
    return this.mfa.confirm(p.userId, dto.code, req);
  }

  @Post('disable')
  @HttpCode(200)
  @ApiOperation({ operationId: 'mfaDisable' })
  @ApiOkResponse({ type: MfaStatusDto })
  disable(@Body() dto: MfaCodeDto, @CurrentPrincipal() p: TAuthPrincipal, @Req() req: Request) {
    return this.mfa.disable(p.userId, dto.code, req);
  }
}
