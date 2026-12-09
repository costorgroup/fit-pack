import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../../../common/exceptions/app.exception.js';
import { APP_CONFIG } from '../../../config/config.module.js';
import type { TAppConfig } from '../../../config/env.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { AuditService } from '../../audit/audit.service.js';
import type { MfaRecoveryCodesDto, MfaSetupDto, MfaStatusDto } from './mfa.dto.js';
import {
  base32Encode,
  decryptSecret,
  encryptSecret,
  hashRecoveryCode,
  newRecoveryCodes,
  newSecret,
  otpauthUrl,
  verifyTotp,
} from './totp.js';

const invalidCode = () =>
  new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
    code: ['Kod nije ispravan ili je istekao.'],
  });

/** Staff two-factor sign-in with TOTP (ADR 013). */
@Injectable()
export class MfaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  private key = () => this.config.security.mfaEncryptionKey;

  async status(userId: string): Promise<MfaStatusDto> {
    const row = await this.prisma.userMfa.findUnique({ where: { userId } });
    return {
      enabled: !!row?.enabledAt,
      required: this.config.security.staffMfaRequired,
      enabledAt: row?.enabledAt?.toISOString() ?? null,
      recoveryCodesLeft: row?.enabledAt ? row.recoveryCodeHashes.length : 0,
    };
  }

  /** Starts (or restarts) enrollment; the secret only becomes active after confirmation. */
  async setup(userId: string): Promise<MfaSetupDto> {
    const existing = await this.prisma.userMfa.findUnique({ where: { userId } });
    if (existing?.enabledAt) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Potvrda u dva koraka je već uključena.',
      );
    }
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const secret = newSecret();
    await this.prisma.userMfa.upsert({
      where: { userId },
      create: {
        userId,
        secretCiphertext: encryptSecret(secret, this.key()),
        recoveryCodeHashes: [],
      },
      update: {
        secretCiphertext: encryptSecret(secret, this.key()),
        lastUsedStep: null,
        recoveryCodeHashes: [],
      },
    });
    return {
      secret: base32Encode(secret),
      otpauthUrl: otpauthUrl('FitPack Admin', user.email, secret),
    };
  }

  async confirm(userId: string, code: string, req: Request): Promise<MfaRecoveryCodesDto> {
    const row = await this.prisma.userMfa.findUnique({ where: { userId } });
    if (!row || row.enabledAt)
      throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Prvo pokrenite podešavanje.');
    const step = verifyTotp(
      decryptSecret(row.secretCiphertext, this.key()),
      code,
      new Date(),
      null,
    );
    if (step === null) throw invalidCode();
    const recoveryCodes = newRecoveryCodes();
    await this.prisma.userMfa.update({
      where: { userId },
      data: {
        enabledAt: new Date(),
        lastUsedStep: step,
        recoveryCodeHashes: recoveryCodes.map(hashRecoveryCode),
      },
    });
    await this.audit.record({
      action: 'mfa.enable',
      entityType: 'User',
      entityId: userId,
      actorUserId: userId,
      request: req,
    });
    return { recoveryCodes };
  }

  async disable(userId: string, code: string, req: Request) {
    if (this.config.security.staffMfaRequired) {
      throw new AppException(
        'FORBIDDEN',
        HttpStatus.FORBIDDEN,
        'Potvrda u dva koraka je obavezna za zaposlene.',
      );
    }
    if (!(await this.verify(userId, code))) throw invalidCode();
    await this.prisma.userMfa.delete({ where: { userId } });
    await this.audit.record({
      action: 'mfa.disable',
      entityType: 'User',
      entityId: userId,
      actorUserId: userId,
      request: req,
    });
    return this.status(userId);
  }

  /**
   * Login check: a fresh TOTP code (never the same step twice) or an unused recovery code
   * (consumed). Atomic per user so two requests cannot reuse one code.
   */
  async verify(userId: string, code: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "userId" FROM "user_mfa" WHERE "userId" = ${userId}::uuid FOR UPDATE`;
      const row = await tx.userMfa.findUnique({ where: { userId } });
      if (!row?.enabledAt) return false;
      const value = code.trim();
      if (/^\d{6}$/.test(value)) {
        const step = verifyTotp(
          decryptSecret(row.secretCiphertext, this.key()),
          value,
          new Date(),
          row.lastUsedStep,
        );
        if (step === null) return false;
        await tx.userMfa.update({ where: { userId }, data: { lastUsedStep: step } });
        return true;
      }
      const hash = hashRecoveryCode(value);
      if (!row.recoveryCodeHashes.includes(hash)) return false;
      await tx.userMfa.update({
        where: { userId },
        data: { recoveryCodeHashes: row.recoveryCodeHashes.filter((h) => h !== hash) },
      });
      return true;
    });
  }

  isEnabled = async (userId: string) =>
    !!(await this.prisma.userMfa.findUnique({ where: { userId } }))?.enabledAt;
}
