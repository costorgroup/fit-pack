import { HttpStatus, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { type Prisma, type VerificationPurpose } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import {
  randomNumericCode,
  randomToken,
  safeEqualHex,
  sha256Hex,
} from '../../common/security/crypto.js';
import { PrismaService } from '../../database/prisma.service.js';

export const VERIFICATION_TTL_MS: Record<VerificationPurpose, number> = {
  EMAIL_VERIFICATION: 24 * 3_600_000,
  PASSWORD_RESET: 60 * 60_000,
  STAFF_INVITE: 7 * 86_400_000,
  HOUSEHOLD_INVITE: 7 * 86_400_000,
};
export const MAX_CODE_ATTEMPTS = 5;
export const RESEND_COOLDOWN_MS = 60_000;

const codeHash = (tokenId: string, code: string) => sha256Hex(`${tokenId}:${code}`);
const invalid = () => new AppException('TOKEN_INVALID', HttpStatus.BAD_REQUEST);

@Injectable()
export class VerificationService {
  constructor(private readonly prisma: PrismaService) {}

  /** Issues a new token (and code for email verification), superseding older ones. */
  async issue(
    tx: Prisma.TransactionClient,
    userId: string,
    purpose: VerificationPurpose,
    options: { email?: string } = {},
  ): Promise<{ token: string; code: string | null; expiresAt: Date }> {
    const now = new Date();
    await tx.verificationToken.updateMany({
      where: { userId, purpose, consumedAt: null },
      data: { consumedAt: now },
    });
    const id = randomUUID();
    const token = randomToken();
    const code = purpose === 'EMAIL_VERIFICATION' ? randomNumericCode() : null;
    const expiresAt = new Date(now.getTime() + VERIFICATION_TTL_MS[purpose]);
    await tx.verificationToken.create({
      data: {
        id,
        userId,
        purpose,
        tokenHash: sha256Hex(token),
        codeHash: code ? codeHash(id, code) : null,
        email: options.email ?? null,
        expiresAt,
      },
    });
    return { token, code, expiresAt };
  }

  /** True if a token of this purpose was issued within the resend cooldown. */
  async issuedRecently(userId: string, purpose: VerificationPurpose): Promise<boolean> {
    const recent = await this.prisma.verificationToken.findFirst({
      where: { userId, purpose, createdAt: { gt: new Date(Date.now() - RESEND_COOLDOWN_MS) } },
      select: { id: true },
    });
    return !!recent;
  }

  /** Atomically consumes a link token. Returns the owning user id. */
  async consumeToken(
    tx: Prisma.TransactionClient,
    token: string,
    purpose: VerificationPurpose,
  ): Promise<string> {
    const record = await tx.verificationToken.findUnique({
      where: { tokenHash: sha256Hex(token) },
    });
    if (!record || record.purpose !== purpose) throw invalid();
    await this.claim(tx, record.id, record.expiresAt);
    return record.userId;
  }

  /** An unconsumed, unexpired link token (read-only, e.g. to show who sent an invitation). */
  async peekToken(token: string, purpose: VerificationPurpose) {
    const record = await this.prisma.verificationToken.findUnique({
      where: { tokenHash: sha256Hex(token) },
    });
    if (
      !record ||
      record.purpose !== purpose ||
      record.consumedAt ||
      record.expiresAt <= new Date()
    )
      throw invalid();
    return record;
  }

  /** Verifies a 6-digit code for the user's latest active token; bounded attempts. */
  async consumeCode(
    tx: Prisma.TransactionClient,
    userId: string,
    purpose: VerificationPurpose,
    code: string,
  ): Promise<void> {
    const record = await tx.verificationToken.findFirst({
      where: { userId, purpose, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!record?.codeHash || record.attemptCount >= MAX_CODE_ATTEMPTS) throw invalid();
    if (!safeEqualHex(record.codeHash, codeHash(record.id, code))) {
      // Committed by the caller using a separate write so failed attempts always count.
      await this.prisma.verificationToken.update({
        where: { id: record.id },
        data: { attemptCount: { increment: 1 } },
      });
      throw invalid();
    }
    await this.claim(tx, record.id, record.expiresAt);
  }

  private async claim(tx: Prisma.TransactionClient, id: string, expiresAt: Date): Promise<void> {
    if (expiresAt <= new Date()) throw invalid();
    const result = await tx.verificationToken.updateMany({
      where: { id, consumedAt: null, attemptCount: { lt: MAX_CODE_ATTEMPTS } },
      data: { consumedAt: new Date() },
    });
    if (result.count !== 1) throw invalid();
  }
}
