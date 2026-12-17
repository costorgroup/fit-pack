import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { type ClientType, type SessionAudience } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { randomToken, sha256Hex } from '../../common/security/crypto.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { TokenService } from './token.service.js';
import { deviceLabel } from '../../common/http/device-label.js';

const DAY_MS = 86_400_000;
export const SESSION_LIFETIME_MS: Record<SessionAudience, number> = {
  CUSTOMER: 30 * DAY_MS, // sliding: extended on every refresh
  STAFF: 12 * 3_600_000, // absolute
};
/** Concurrent refreshes (two tabs) within this window are not treated as token theft. */
export const REFRESH_REUSE_GRACE_MS = 10_000;

export type TIssuedTokens = {
  sessionId: string;
  accessToken: string;
  accessTokenExpiresAt: Date;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
};

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
  ) {}

  async create(input: {
    userId: string;
    audience: SessionAudience;
    clientType: ClientType;
    userAgent?: string | undefined;
  }): Promise<TIssuedTokens> {
    const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS[input.audience]);
    const refreshToken = randomToken();
    const session = await this.prisma.userSession.create({
      data: {
        userId: input.userId,
        audience: input.audience,
        clientType: input.clientType,
        userAgent: input.userAgent?.slice(0, 512) ?? null,
        deviceLabel: deviceLabel(input.clientType, input.userAgent),
        expiresAt,
        refreshTokens: { create: { tokenHash: sha256Hex(refreshToken), expiresAt } },
      },
    });
    const access = await this.tokens.signAccess({
      userId: input.userId,
      sessionId: session.id,
      audience: input.audience,
    });
    return {
      sessionId: session.id,
      accessToken: access.token,
      accessTokenExpiresAt: access.expiresAt,
      refreshToken,
      refreshTokenExpiresAt: expiresAt,
    };
  }

  /** Rotates a refresh token. Reuse of a rotated token revokes the whole session. */
  async rotate(refreshToken: string, expectedAudience: SessionAudience): Promise<TIssuedTokens> {
    const now = new Date();
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256Hex(refreshToken) },
      include: { session: true },
    });
    const unauthorized = () => new AppException('AUTH_REQUIRED', HttpStatus.UNAUTHORIZED);
    if (!record) throw unauthorized();
    const { session } = record;
    if (session.revokedAt || session.expiresAt <= now || record.expiresAt <= now) {
      throw unauthorized();
    }
    if (session.audience !== expectedAudience) throw unauthorized();

    if (record.usedAt) {
      if (now.getTime() - record.usedAt.getTime() > REFRESH_REUSE_GRACE_MS) {
        this.logger.warn(`Refresh token reuse detected; revoking session ${session.id}`);
        await this.revoke(session.id, 'REFRESH_TOKEN_REUSE');
        await this.audit.record({
          action: 'session.revoked_reuse',
          entityType: 'UserSession',
          entityId: session.id,
          actorUserId: null,
          after: { userId: session.userId },
        });
      }
      throw unauthorized();
    }

    const expiresAt =
      session.audience === 'CUSTOMER'
        ? new Date(now.getTime() + SESSION_LIFETIME_MS.CUSTOMER)
        : session.expiresAt;
    const nextToken = randomToken();
    const rotated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.refreshToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) return false;
      await tx.refreshToken.create({
        data: { sessionId: session.id, tokenHash: sha256Hex(nextToken), expiresAt },
      });
      await tx.userSession.update({
        where: { id: session.id },
        data: { lastUsedAt: now, expiresAt },
      });
      return true;
    });
    if (!rotated) throw unauthorized();

    const access = await this.tokens.signAccess({
      userId: session.userId,
      sessionId: session.id,
      audience: session.audience,
    });
    return {
      sessionId: session.id,
      accessToken: access.token,
      accessTokenExpiresAt: access.expiresAt,
      refreshToken: nextToken,
      refreshTokenExpiresAt: expiresAt,
    };
  }

  /** Session id owning a refresh token (for logout), without validating it further. */
  async findSessionIdByRefreshToken(refreshToken: string): Promise<string | null> {
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256Hex(refreshToken) },
      select: { sessionId: true },
    });
    return record?.sessionId ?? null;
  }

  async revoke(sessionId: string, reason: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  async revokeAllForUser(
    userId: string,
    reason: string,
    exceptSessionId?: string,
  ): Promise<number> {
    const result = await this.prisma.userSession.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
    return result.count;
  }
}
