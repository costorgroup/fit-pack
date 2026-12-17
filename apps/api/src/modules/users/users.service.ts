import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { type TAuthPrincipal, type TAudience } from '../../common/auth/principal.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { normalizeSerbianPhone } from '../../common/phone/serbian-phone.js';
import { PrismaService } from '../../database/prisma.service.js';
import { type MeDto, type SessionDto, type UpdateMeDto } from './dto/me.dto.js';
import { deviceLabel } from '../../common/http/device-label.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  async getMe(userId: string, audience: TAudience): Promise<MeDto> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        customerProfile: true,
        mfa: true,
        roles: {
          include: { role: { include: { permissions: { include: { permission: true } } } } },
        },
      },
    });
    const permissions =
      audience === 'STAFF'
        ? [
            ...new Set(
              user.roles.flatMap((ur) => ur.role.permissions.map((rp) => rp.permission.code)),
            ),
          ].sort()
        : [];
    return {
      id: user.id,
      email: user.email,
      emailVerified: !!user.emailVerifiedAt,
      displayName: user.customerProfile?.displayName ?? null,
      phoneE164: user.phoneE164,
      themeMode: user.themeMode,
      audience,
      roles: [...new Set(user.roles.map((ur) => ur.role.code))].sort(),
      permissions,
      onboardingState: user.customerProfile?.onboardingState ?? 'NOT_STARTED',
      createdAt: user.createdAt.toISOString(),
      mfaEnabled: !!user.mfa?.enabledAt,
      mfaEnrollmentRequired:
        audience === 'STAFF' && this.config.security.staffMfaRequired && !user.mfa?.enabledAt,
    };
  }

  async updateMe(principal: TAuthPrincipal, dto: UpdateMeDto): Promise<MeDto> {
    let phoneE164: string | null | undefined;
    if (dto.phone !== undefined) {
      phoneE164 = dto.phone.trim() === '' ? null : normalizeSerbianPhone(dto.phone);
      if (phoneE164 === null && dto.phone.trim() !== '') {
        throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
          phone: ['Unesite ispravan broj telefona (npr. 064 123 4567).'],
        });
      }
    }
    await this.prisma.$transaction(async (tx) => {
      const current = await tx.user.findUniqueOrThrow({ where: { id: principal.userId } });
      await tx.user.update({
        where: { id: principal.userId },
        data: {
          ...(dto.themeMode ? { themeMode: dto.themeMode } : {}),
          ...(phoneE164 !== undefined
            ? {
                phoneE164,
                phoneVerifiedAt: phoneE164 === current.phoneE164 ? current.phoneVerifiedAt : null,
              }
            : {}),
        },
      });
      if (dto.displayName !== undefined) {
        await tx.customerProfile.upsert({
          where: { userId: principal.userId },
          update: { displayName: dto.displayName.trim() },
          create: { userId: principal.userId, displayName: dto.displayName.trim() },
        });
      }
    });
    return this.getMe(principal.userId, principal.audience);
  }

  async listSessions(principal: TAuthPrincipal): Promise<SessionDto[]> {
    const sessions = await this.prisma.userSession.findMany({
      where: { userId: principal.userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: 'desc' },
    });
    return sessions.map((s) => ({
      id: s.id,
      clientType: s.clientType,
      userAgent: s.userAgent,
      deviceLabel: s.deviceLabel ?? deviceLabel(s.clientType, s.userAgent),
      createdAt: s.createdAt.toISOString(),
      lastUsedAt: s.lastUsedAt.toISOString(),
      current: s.id === principal.sessionId,
    }));
  }
}
