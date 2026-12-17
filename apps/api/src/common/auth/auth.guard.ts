import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { COOKIE_NAMES, readCookie } from '../../modules/auth/cookies.js';
import { TokenService } from '../../modules/auth/token.service.js';
import { LegalService } from '../../modules/legal/legal.service.js';
import { AppException } from '../exceptions/app.exception.js';
import { getClient, usesCookies } from '../http/client-context.js';
import {
  ALLOW_WITHOUT_LEGAL_KEY,
  ALLOW_WITHOUT_MFA_KEY,
  IS_PUBLIC_KEY,
  REQUIRE_VERIFIED_EMAIL_KEY,
  REQUIRED_PERMISSIONS_KEY,
  STAFF_ONLY_KEY,
  HOUSEHOLD_SCOPED_KEY,
  PERSON_HEADER,
} from './auth.decorators.js';
import { type TAuthPrincipal } from './principal.js';

const LAST_USED_RESOLUTION_MS = 5 * 60_000;

/**
 * Global deny-by-default guard (ADR 003). Authenticates with a bearer token, or with the
 * client's access cookie when `x-fp-client` is web/admin. The session row is checked on every
 * request so revocation is immediate. Permissions are granted to STAFF sessions only.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
    private readonly legal: LegalService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const targets = [context.getHandler(), context.getClass()];
    const request = context.switchToHttp().getRequest<Request>();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets);
    const token = this.extractToken(request);

    if (isPublic) {
      // Optional authentication (e.g. logout); failures are ignored.
      if (token) request.principal = await this.authenticate(token).catch(() => undefined);
      return true;
    }
    if (!token) throw new AppException('AUTH_REQUIRED', HttpStatus.UNAUTHORIZED);
    let principal = await this.authenticate(token);
    const signedInUserId = principal.userId;
    if (this.reflector.getAllAndOverride<boolean>(HOUSEHOLD_SCOPED_KEY, targets)) {
      principal = await this.actAsMember(principal, request.header(PERSON_HEADER));
    }
    request.principal = principal;

    const required = this.reflector.getAllAndMerge<string[]>(REQUIRED_PERMISSIONS_KEY, targets);
    const staffOnly = this.reflector.getAllAndOverride<boolean>(STAFF_ONLY_KEY, targets);
    if ((staffOnly || required.length > 0) && principal.audience !== 'STAFF') {
      throw new AppException('FORBIDDEN', HttpStatus.FORBIDDEN);
    }
    if (required.some((permission) => !principal.permissions.has(permission))) {
      throw new AppException('FORBIDDEN', HttpStatus.FORBIDDEN);
    }
    // Policy: staff work only after two-factor enrollment (enrollment routes stay reachable).
    if (
      this.config.security.staffMfaRequired &&
      principal.audience === 'STAFF' &&
      (staffOnly || required.length > 0) &&
      !principal.mfaEnabled &&
      !this.reflector.getAllAndOverride<boolean>(ALLOW_WITHOUT_MFA_KEY, targets)
    ) {
      throw new AppException('MFA_ENROLLMENT_REQUIRED', HttpStatus.FORBIDDEN);
    }
    // Customers confirm terms / privacy policy in force before ordinary use (ADR 037). Checked
    // for the signed-in account (not a household member it acts for); staff are never gated.
    if (
      principal.audience === 'CUSTOMER' &&
      !this.reflector.getAllAndOverride<boolean>(ALLOW_WITHOUT_LEGAL_KEY, targets)
    ) {
      await this.legal.assertAccepted(signedInUserId);
    }
    if (
      this.reflector.getAllAndOverride<boolean>(REQUIRE_VERIFIED_EMAIL_KEY, targets) &&
      !principal.emailVerified
    ) {
      throw new AppException('EMAIL_NOT_VERIFIED', HttpStatus.FORBIDDEN);
    }
    return true;
  }

  /** Switches a customer principal to a household member it manages (else refuses). */
  private async actAsMember(
    principal: TAuthPrincipal,
    personId: string | undefined,
  ): Promise<TAuthPrincipal> {
    const id = personId?.trim();
    if (!id || id === principal.userId || principal.audience !== 'CUSTOMER') return principal;
    const member = /^[0-9a-f-]{36}$/i.test(id)
      ? await this.prisma.user.findFirst({
          where: { id, managedById: principal.userId, status: 'ACTIVE' },
          select: { id: true },
        })
      : null;
    if (!member) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    return { ...principal, userId: member.id, actingUserId: principal.userId };
  }

  private extractToken(request: Request): string | undefined {
    const header = request.header('authorization');
    if (header?.startsWith('Bearer ')) return header.slice(7).trim() || undefined;
    const client = getClient(request);
    return usesCookies(client) ? readCookie(request, COOKIE_NAMES[client].access) : undefined;
  }

  private async authenticate(token: string): Promise<TAuthPrincipal> {
    const claims = await this.tokens.verifyAccess(token);
    const now = new Date();
    const session = await this.prisma.userSession.findFirst({
      where: {
        id: claims.sessionId,
        userId: claims.userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      select: {
        audience: true,
        lastUsedAt: true,
        user: {
          select: {
            status: true,
            emailVerifiedAt: true,
            mfa: { select: { enabledAt: true } },
            roles: {
              select: {
                role: {
                  select: {
                    code: true,
                    permissions: { select: { permission: { select: { code: true } } } },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!session || session.audience !== claims.audience || session.user.status !== 'ACTIVE') {
      throw new AppException('AUTH_REQUIRED', HttpStatus.UNAUTHORIZED);
    }
    if (now.getTime() - session.lastUsedAt.getTime() > LAST_USED_RESOLUTION_MS) {
      void this.prisma.userSession
        .update({ where: { id: claims.sessionId }, data: { lastUsedAt: now } })
        .catch(() => undefined);
    }
    const roles = session.user.roles.map((ur) => ur.role);
    return {
      userId: claims.userId,
      sessionId: claims.sessionId,
      audience: session.audience,
      emailVerified: !!session.user.emailVerifiedAt,
      roles: [...new Set(roles.map((r) => r.code))],
      permissions: new Set(
        session.audience === 'STAFF'
          ? roles.flatMap((r) => r.permissions.map((p) => p.permission.code))
          : [],
      ),
      mfaEnabled: !!session.user.mfa?.enabledAt,
    };
  }
}
