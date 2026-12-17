import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  AllowWithoutLegalAcceptance,
  AuthRateLimit,
  CurrentPrincipal,
  Public,
} from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { getClient, usesCookies } from '../../common/http/client-context.js';
import { Inject } from '@nestjs/common';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { type MeDto } from '../users/dto/me.dto.js';
import { AuthService } from './auth.service.js';
import { clearAuthCookies, COOKIE_NAMES, readCookie, setAuthCookies } from './cookies.js';
import {
  AcceptedDto,
  AuthResultDto,
  ChangePasswordDto,
  EmailOnlyDto,
  LoginDto,
  RefreshDto,
  RegisterDto,
  NotMeDto,
  TokenPasswordDto,
  VerifyEmailDto,
} from './dto/auth.dto.js';
import { type TIssuedTokens } from './session.service.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { HttpStatus } from '@nestjs/common';

const accepted = (message: string): AcceptedDto => ({ message });

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  /** Cookies for web/admin; tokens in the body only for mobile (ADR 003). */
  private respond(
    req: Request,
    res: Response,
    result: { tokens: TIssuedTokens; me: MeDto },
  ): AuthResultDto {
    const client = getClient(req);
    const body: AuthResultDto = {
      user: result.me,
      accessTokenExpiresAt: result.tokens.accessTokenExpiresAt.toISOString(),
    };
    if (usesCookies(client)) {
      setAuthCookies(res, client, result.tokens, this.config.cookieSecure);
      return body;
    }
    return {
      ...body,
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
      refreshTokenExpiresAt: result.tokens.refreshTokenExpiresAt.toISOString(),
    };
  }

  @Post('register')
  @Public()
  @AuthRateLimit()
  @HttpCode(202)
  @ApiOperation({
    operationId: 'register',
    summary: 'Create a customer account (enumeration-safe)',
  })
  @ApiAcceptedResponse({ type: AcceptedDto })
  async register(@Body() dto: RegisterDto, @Req() req: Request): Promise<AcceptedDto> {
    await this.auth.register(dto, getClient(req));
    return accepted('Ako je adresa ispravna, poslali smo poruku za potvrdu e-pošte.');
  }

  @Post('verify-email')
  @Public()
  @AuthRateLimit()
  @HttpCode(204)
  @ApiOperation({
    operationId: 'verifyEmail',
    summary: 'Confirm email with link token or email + code',
  })
  @ApiNoContentResponse()
  async verifyEmail(@Body() dto: VerifyEmailDto): Promise<void> {
    await this.auth.verifyEmail(dto);
  }

  @Post('resend-verification')
  @Public()
  @AuthRateLimit()
  @HttpCode(202)
  @ApiOperation({ operationId: 'resendVerification' })
  @ApiAcceptedResponse({ type: AcceptedDto })
  async resend(@Body() dto: EmailOnlyDto): Promise<AcceptedDto> {
    await this.auth.resendVerification(dto.email);
    return accepted('Ako nalog čeka potvrdu, poslali smo novu poruku.');
  }

  @Post('login')
  @Public()
  @AuthRateLimit()
  @HttpCode(200)
  @ApiOperation({ operationId: 'login' })
  @ApiOkResponse({ type: AuthResultDto })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResultDto> {
    return this.respond(req, res, await this.auth.login(dto, getClient(req), req));
  }

  @Post('refresh')
  @Public()
  @AuthRateLimit()
  @HttpCode(200)
  @ApiOperation({ operationId: 'refreshSession', summary: 'Rotate the refresh token' })
  @ApiOkResponse({ type: AuthResultDto })
  async refresh(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResultDto> {
    const client = getClient(req);
    const token = usesCookies(client)
      ? readCookie(req, COOKIE_NAMES[client].refresh)
      : dto.refreshToken;
    if (!token) throw new AppException('AUTH_REQUIRED', HttpStatus.UNAUTHORIZED);
    try {
      return this.respond(req, res, await this.auth.refresh(token, client));
    } catch (error) {
      if (usesCookies(client)) clearAuthCookies(res, client, this.config.cookieSecure);
      throw error;
    }
  }

  @Post('logout')
  @Public()
  @HttpCode(204)
  @ApiOperation({ operationId: 'logout', summary: 'End the current session' })
  @ApiNoContentResponse()
  async logout(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const client = getClient(req);
    const token = usesCookies(client)
      ? readCookie(req, COOKIE_NAMES[client].refresh)
      : dto.refreshToken;
    await this.auth.logout(token, req.principal);
    if (usesCookies(client)) clearAuthCookies(res, client, this.config.cookieSecure);
  }

  @Post('logout-all')
  @AllowWithoutLegalAcceptance()
  @HttpCode(204)
  @ApiOperation({ operationId: 'logoutAll', summary: 'End every session of the current user' })
  @ApiNoContentResponse()
  async logoutAll(
    @CurrentPrincipal() principal: TAuthPrincipal,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logoutAll(principal, req);
    const client = getClient(req);
    if (usesCookies(client)) clearAuthCookies(res, client, this.config.cookieSecure);
  }

  @Post('forgot-password')
  @Public()
  @AuthRateLimit()
  @HttpCode(202)
  @ApiOperation({ operationId: 'forgotPassword' })
  @ApiAcceptedResponse({ type: AcceptedDto })
  async forgotPassword(@Body() dto: EmailOnlyDto, @Req() req: Request): Promise<AcceptedDto> {
    await this.auth.forgotPassword(dto.email, getClient(req));
    return accepted('Ako nalog postoji, poslali smo link za promenu lozinke.');
  }

  @Post('reset-password')
  @Public()
  @AuthRateLimit()
  @HttpCode(204)
  @ApiOperation({ operationId: 'resetPassword' })
  @ApiNoContentResponse()
  async resetPassword(@Body() dto: TokenPasswordDto, @Req() req: Request): Promise<void> {
    await this.auth.setPasswordWithToken(dto.token, dto.password, 'PASSWORD_RESET', req);
  }

  @Post('accept-invite')
  @Public()
  @AuthRateLimit()
  @HttpCode(204)
  @ApiOperation({
    operationId: 'acceptStaffInvite',
    summary: 'Set password from a staff invitation',
  })
  @ApiNoContentResponse()
  async acceptInvite(@Body() dto: TokenPasswordDto, @Req() req: Request): Promise<void> {
    await this.auth.setPasswordWithToken(dto.token, dto.password, 'STAFF_INVITE', req);
  }

  @Post('not-me')
  @Public()
  @AuthRateLimit()
  @HttpCode(204)
  @ApiOperation({
    operationId: 'notMe',
    summary: '"Nisam bio ja": sign out every device and send a new-password link',
  })
  @ApiNoContentResponse()
  async notMe(@Body() dto: NotMeDto, @Req() req: Request): Promise<void> {
    await this.auth.notMe(dto.token, req);
  }

  @Post('change-password')
  @AllowWithoutLegalAcceptance()
  @AuthRateLimit()
  @HttpCode(204)
  @ApiOperation({ operationId: 'changePassword', summary: 'Change password; other sessions end' })
  @ApiNoContentResponse()
  async changePassword(
    @CurrentPrincipal() principal: TAuthPrincipal,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
  ): Promise<void> {
    await this.auth.changePassword(principal, dto.currentPassword, dto.newPassword, req);
  }
}
