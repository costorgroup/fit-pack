import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  existingAccountEmail,
  passwordChangedEmail,
  passwordResetEmail,
  verificationEmail,
} from '@fitpack/emails';
import type { Request } from 'express';
import { type ClientType, Prisma, type SessionAudience } from '../../generated/prisma/client.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { type TClient } from '../../common/http/client-context.js';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { EmailOutboxService } from '../email/email-outbox.service.js';
import { FeaturesService } from '../features/features.service.js';
import { UsersService } from '../users/users.service.js';
import { type MeDto } from '../users/dto/me.dto.js';
import { MfaService } from './mfa/mfa.service.js';
import { PasswordService } from './password.service.js';
import { type TIssuedTokens, SessionService } from './session.service.js';
import { VERIFICATION_TTL_MS, VerificationService } from './verification.service.js';

export const TERMS_VERSION = '2026-11-draft';
export const MAX_FAILED_LOGINS = 10;
export const LOCKOUT_MS = 15 * 60_000;
const NOTICE_COOLDOWN_MS = 10 * 60_000;

export const audienceForClient = (client: TClient | null): SessionAudience =>
  client === 'admin' ? 'STAFF' : 'CUSTOMER';

const clientTypeFor = (client: TClient | null): ClientType =>
  client === 'web'
    ? 'WEB'
    : client === 'admin'
      ? 'ADMIN'
      : client === 'mobile'
        ? 'MOBILE'
        : 'OTHER';

const invalidCredentials = () => new AppException('INVALID_CREDENTIALS', HttpStatus.UNAUTHORIZED);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly verification: VerificationService,
    private readonly outbox: EmailOutboxService,
    private readonly users: UsersService,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
    private readonly mfa: MfaService,
    private readonly features: FeaturesService,
  ) {}

  /**
   * Always resolves the same way whether or not the email exists (no enumeration). Refused for
   * everyone while an administrator has account sign-up switched off (ADR 033).
   */
  async register(input: {
    email: string;
    password: string;
    displayName?: string | undefined;
  }): Promise<void> {
    if (!(await this.features.isEnabled('accounts.registration'))) {
      throw new AppException('REGISTRATION_CLOSED', HttpStatus.FORBIDDEN);
    }
    const brand = await this.outbox.brand();
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      await this.notifyExistingAccount(input.email);
      return;
    }
    const passwordHash = await this.passwords.hash(input.password);
    try {
      await this.prisma.$transaction(async (tx) => {
        const customerRole = await tx.role.findUniqueOrThrow({ where: { code: 'CUSTOMER' } });
        const user = await tx.user.create({
          data: {
            email: input.email,
            passwordHash,
            termsAcceptedAt: new Date(),
            termsVersion: TERMS_VERSION,
            customerProfile: { create: { displayName: input.displayName?.trim() || null } },
            roles: { create: { roleId: customerRole.id } },
          },
        });
        const issued = await this.verification.issue(tx, user.id, 'EMAIL_VERIFICATION');
        await this.outbox.enqueue(tx, {
          userId: user.id,
          template: 'email_verification',
          to: user.email,
          email: verificationEmail(brand, {
            displayName: input.displayName ?? null,
            link: `${this.config.webAppUrl}/verify-email?token=${encodeURIComponent(issued.token)}`,
            code: issued.code ?? '',
            validHours: VERIFICATION_TTL_MS.EMAIL_VERIFICATION / 3_600_000,
          }),
        });
      });
    } catch (error) {
      // Concurrent registration of the same email: behave exactly like "already exists".
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        await this.notifyExistingAccount(input.email);
        return;
      }
      throw error;
    }
  }

  private async notifyExistingAccount(email: string): Promise<void> {
    if (await this.outbox.recentlySent(email, 'existing_account', NOTICE_COOLDOWN_MS)) return;
    const brand = await this.outbox.brand();
    await this.prisma.$transaction((tx) =>
      this.outbox.enqueue(tx, {
        template: 'existing_account',
        to: email,
        email: existingAccountEmail(brand, {
          loginLink: `${this.config.webAppUrl}/login`,
          resetLink: `${this.config.webAppUrl}/forgot-password`,
        }),
      }),
    );
  }

  async verifyEmail(input: {
    token?: string | undefined;
    email?: string | undefined;
    code?: string | undefined;
  }): Promise<void> {
    if (!input.token && !(input.email && input.code)) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        code: ['Unesite kod iz poruke.'],
      });
    }
    await this.prisma.$transaction(async (tx) => {
      let userId: string;
      if (input.token) {
        userId = await this.verification.consumeToken(tx, input.token, 'EMAIL_VERIFICATION');
      } else {
        const user = await tx.user.findUnique({ where: { email: input.email! } });
        if (!user) throw new AppException('TOKEN_INVALID', HttpStatus.BAD_REQUEST);
        await this.verification.consumeCode(tx, user.id, 'EMAIL_VERIFICATION', input.code!);
        userId = user.id;
      }
      await tx.user.updateMany({
        where: { id: userId, emailVerifiedAt: null },
        data: { emailVerifiedAt: new Date() },
      });
    });
  }

  async resendVerification(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { customerProfile: true },
    });
    if (!user || user.emailVerifiedAt || user.status !== 'ACTIVE') return;
    if (await this.verification.issuedRecently(user.id, 'EMAIL_VERIFICATION')) return;
    const brand = await this.outbox.brand();
    await this.prisma.$transaction(async (tx) => {
      const issued = await this.verification.issue(tx, user.id, 'EMAIL_VERIFICATION');
      await this.outbox.enqueue(tx, {
        userId: user.id,
        template: 'email_verification',
        to: user.email,
        email: verificationEmail(brand, {
          displayName: user.customerProfile?.displayName ?? null,
          link: `${this.config.webAppUrl}/verify-email?token=${encodeURIComponent(issued.token)}`,
          code: issued.code ?? '',
          validHours: VERIFICATION_TTL_MS.EMAIL_VERIFICATION / 3_600_000,
        }),
      });
    });
  }

  async login(
    input: { email: string; password: string; otp?: string },
    client: TClient | null,
    req: Request,
  ): Promise<{ tokens: TIssuedTokens; me: MeDto }> {
    const audience = audienceForClient(client);
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      include: { roles: { include: { role: true } } },
    });
    if (!user?.passwordHash) {
      await this.passwords.verifyDummy(input.password);
      throw invalidCredentials();
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppException(
        'RATE_LIMITED',
        HttpStatus.TOO_MANY_REQUESTS,
        'Previše neuspešnih pokušaja. Pokušajte ponovo za nekoliko minuta.',
      );
    }
    const valid = await this.passwords.verify(user.passwordHash, input.password);
    if (!valid) {
      const failures = user.failedLoginCount + 1;
      await this.prisma.user.update({
        where: { id: user.id },
        data:
          failures >= MAX_FAILED_LOGINS
            ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCKOUT_MS) }
            : { failedLoginCount: failures },
      });
      throw invalidCredentials();
    }
    if (user.status !== 'ACTIVE') throw invalidCredentials();
    if (audience === 'STAFF' && !user.roles.some((ur) => ur.role.isStaff)) {
      throw new AppException(
        'FORBIDDEN',
        HttpStatus.FORBIDDEN,
        'Ovaj nalog nema pristup administraciji.',
      );
    }
    // Staff with two-factor sign-in: a fresh code (or recovery code) after the password.
    if (audience === 'STAFF' && (await this.mfa.isEnabled(user.id))) {
      if (!input.otp) throw new AppException('MFA_REQUIRED', HttpStatus.UNAUTHORIZED);
      if (!(await this.mfa.verify(user.id, input.otp))) {
        await this.prisma.user.update({
          where: { id: user.id },
          data: { failedLoginCount: { increment: 1 } },
        });
        throw new AppException(
          'MFA_REQUIRED',
          HttpStatus.UNAUTHORIZED,
          'Kod nije ispravan ili je istekao.',
        );
      }
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    const tokens = await this.sessions.create({
      userId: user.id,
      audience,
      clientType: clientTypeFor(client),
      userAgent: req.header('user-agent'),
    });
    if (audience === 'STAFF') {
      await this.audit.record({
        action: 'staff.login',
        entityType: 'User',
        entityId: user.id,
        actorUserId: user.id,
        request: req,
      });
    }
    return { tokens, me: await this.users.getMe(user.id, audience) };
  }

  async refresh(
    refreshToken: string,
    client: TClient | null,
  ): Promise<{ tokens: TIssuedTokens; me: MeDto }> {
    const audience = audienceForClient(client);
    const tokens = await this.sessions.rotate(refreshToken, audience);
    const session = await this.prisma.userSession.findUniqueOrThrow({
      where: { id: tokens.sessionId },
    });
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: session.userId } });
    if (user.status !== 'ACTIVE') {
      await this.sessions.revoke(session.id, 'USER_DISABLED');
      throw new AppException('AUTH_REQUIRED', HttpStatus.UNAUTHORIZED);
    }
    return { tokens, me: await this.users.getMe(user.id, audience) };
  }

  async logout(
    refreshToken: string | undefined,
    principal: TAuthPrincipal | undefined,
  ): Promise<void> {
    const sessionId =
      principal?.sessionId ??
      (refreshToken ? await this.sessions.findSessionIdByRefreshToken(refreshToken) : null);
    if (sessionId) await this.sessions.revoke(sessionId, 'LOGOUT');
  }

  async logoutAll(principal: TAuthPrincipal, req: Request): Promise<void> {
    const count = await this.sessions.revokeAllForUser(principal.userId, 'LOGOUT_ALL');
    await this.audit.record({
      action: 'session.revoked_all',
      entityType: 'User',
      entityId: principal.userId,
      actorUserId: principal.userId,
      after: { revoked: count },
      request: req,
    });
  }

  async forgotPassword(email: string, client: TClient | null): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status !== 'ACTIVE' || !user.passwordHash) return;
    if (await this.verification.issuedRecently(user.id, 'PASSWORD_RESET')) return;
    const appUrl = client === 'admin' ? this.config.adminAppUrl : this.config.webAppUrl;
    const brand = await this.outbox.brand();
    await this.prisma.$transaction(async (tx) => {
      const issued = await this.verification.issue(tx, user.id, 'PASSWORD_RESET');
      await this.outbox.enqueue(tx, {
        userId: user.id,
        template: 'password_reset',
        to: user.email,
        email: passwordResetEmail(brand, {
          link: `${appUrl}/reset-password?token=${encodeURIComponent(issued.token)}`,
          validMinutes: VERIFICATION_TTL_MS.PASSWORD_RESET / 60_000,
        }),
      });
    });
  }

  /** Password reset (PASSWORD_RESET) or invitation acceptance (STAFF_INVITE). */
  async setPasswordWithToken(
    token: string,
    password: string,
    purpose: 'PASSWORD_RESET' | 'STAFF_INVITE',
    req: Request,
  ): Promise<void> {
    const passwordHash = await this.passwords.hash(password);
    const brand = await this.outbox.brand();
    const userId = await this.prisma.$transaction(async (tx) => {
      const id = await this.verification.consumeToken(tx, token, purpose);
      const user = await tx.user.update({
        where: { id },
        data: {
          passwordHash,
          failedLoginCount: 0,
          lockedUntil: null,
          // Receiving the link proves control of the mailbox.
          emailVerifiedAt: purpose === 'STAFF_INVITE' ? new Date() : undefined,
        },
      });
      if (purpose === 'PASSWORD_RESET') {
        await this.outbox.enqueue(tx, {
          userId: id,
          template: 'password_changed',
          to: user.email,
          email: passwordChangedEmail(brand),
        });
      }
      await this.audit.record(
        {
          action: purpose === 'PASSWORD_RESET' ? 'user.password_reset' : 'staff.invite_accepted',
          entityType: 'User',
          entityId: id,
          actorUserId: id,
          request: req,
        },
        tx,
      );
      return id;
    });
    await this.sessions.revokeAllForUser(userId, purpose);
  }

  async changePassword(
    principal: TAuthPrincipal,
    current: string,
    next: string,
    req: Request,
  ): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: principal.userId } });
    if (!user.passwordHash || !(await this.passwords.verify(user.passwordHash, current))) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        currentPassword: ['Trenutna lozinka nije ispravna.'],
      });
    }
    const passwordHash = await this.passwords.hash(next);
    const brand = await this.outbox.brand();
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await this.outbox.enqueue(tx, {
        userId: user.id,
        template: 'password_changed',
        to: user.email,
        email: passwordChangedEmail(brand),
      });
      await this.audit.record(
        {
          action: 'user.password_changed',
          entityType: 'User',
          entityId: user.id,
          actorUserId: user.id,
          request: req,
        },
        tx,
      );
    });
    await this.sessions.revokeAllForUser(user.id, 'PASSWORD_CHANGED', principal.sessionId);
  }
}
