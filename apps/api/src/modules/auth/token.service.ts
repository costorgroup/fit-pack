import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { jwtVerify, SignJWT } from 'jose';
import { AppException } from '../../common/exceptions/app.exception.js';
import { type TAudience } from '../../common/auth/principal.js';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const ISSUER = 'fitpack-api';

export type TAccessClaims = { userId: string; sessionId: string; audience: TAudience };

@Injectable()
export class TokenService {
  private readonly key: Uint8Array;

  constructor(@Inject(APP_CONFIG) config: TAppConfig) {
    this.key = new TextEncoder().encode(config.jwt.accessSecret);
  }

  async signAccess(claims: TAccessClaims): Promise<{ token: string; expiresAt: Date }> {
    const expiresAt = new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000);
    const token = await new SignJWT({ sid: claims.sessionId })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(claims.userId)
      .setAudience(claims.audience)
      .setIssuer(ISSUER)
      .setIssuedAt()
      .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
      .sign(this.key);
    return { token, expiresAt };
  }

  async verifyAccess(token: string): Promise<TAccessClaims> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        issuer: ISSUER,
        audience: ['CUSTOMER', 'STAFF'],
        algorithms: ['HS256'],
      });
      const audience = Array.isArray(payload.aud) ? payload.aud[0] : payload.aud;
      if (!payload.sub || typeof payload.sid !== 'string' || !audience) throw new Error('claims');
      return { userId: payload.sub, sessionId: payload.sid, audience: audience as TAudience };
    } catch {
      throw new AppException('AUTH_REQUIRED', HttpStatus.UNAUTHORIZED);
    }
  }
}
