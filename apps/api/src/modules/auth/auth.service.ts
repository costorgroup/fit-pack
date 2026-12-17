import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import {
  existingAccountEmail,
  passwordChangedEmail,
  passwordResetEmail,
  verificationEmail,
  accountLockedEmail,
  newDeviceSignInEmail,
} from '@fitpack/emails';
import type { Request } from 'express';
import { type ClientType, Prisma, type SessionAudience } from '../../generated/prisma/client.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { type TClient } from '../../common/http/client-context.js';
import { deviceLabel } from '../../common/http/device-label.js';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { EmailOutboxService } from '../email/email-outbox.service.js';
import { FeaturesService } from '../features/features.service.js';
import { NotificationCenterService } from '../push/notification-center.service.js';
import { type TNotice } from '../push/notification-center.service.js';
import { UsersService } from '../users/users.service.js';
import { type MeDto } from '../users/dto/me.dto.js';
import { type LegalAcceptanceItemDto } from '../legal/dto/legal.dto.js';
import { LegalService } from '../legal/legal.service.js';
import { MfaService } from './mfa/mfa.service.js';
import { notMeToken, readNotMeToken } from './not-me.js';
import { PasswordService } from './password.service.js';
import { type TIssuedTokens, SessionService } from './session.service.js';
import { VERIFICATION_TTL_MS, VerificationService } from './verification.service.js';

export const TERMS_VERSION = '2026-11-draft';
export const MAX_FAILED_LOGINS = 10;
export const LOCKOUT_MS = 15 * 60_000;
const NOTICE_COOLDOWN_MS = 10 * 60_000;
/** A device counts as known when the account signed in with it within this period (ADR 033). */
const NEW_DEVICE_MEMORY_MS = 180 * 24 * 3_600_000;
const PASSWORD_CHANGED_NOTICE = (userId: string): TNotice => ({
  userId,
  category: 'SECURITY',
  template: 'password_changed',
  title: 'Lozinka je promenjena',
  body: 'Ostali uređaji su odjavljeni. Ako to niste bili vi, odmah se javite podršci.',
  href: '/profile/security',
});

export const audienceForClient = (client: TClient | null): SessionAudience =>
  client === 'admin' ? 'STAFF' : 'CUSTOMER';

export const clientTypeFor = (client: TClient | null): ClientType =>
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
    private readonly center: NotificationCenterService,
    private readonly legal: LegalService,
  ) {}

  private readonly logger = new Logger('Auth');

  /**
   * A sign-in from a device this account has not used in the last 180 days (ADR 033): e-mail and
   * a security notice with "Nisam bio ja". The very first sign-in after registration is quiet.
   */
  private async alertNewDevice(
    user: { id: string; email: string },
    sessionId: string,
    client: TClient | null,
  ) {
    const session = await this.prisma.userSession.findUniqueOrThrow({ where: { id: sessionId } });
    const earlier = await this.prisma.userSession.findMany({
      where: {
        userId: user.id,
        id: { not: sessionId },
        createdAt: { gt: new Date(Date.now() - NEW_DEVICE_MEMORY_MS) },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { clientType: true, userAgent: true, deviceLabel: true },
    });
    const total = await this.prisma.userSession.count({
      where: { userId: user.id, id: { not: sessionId } },
    });
    if (total === 0) return;
    const label = session.deviceLabel ?? deviceLabel(session.clientType, session.userAgent);
    const known = earlier.some(
      (s) =>
        s.clientType === session.clientType &&
        (s.deviceLabel ?? deviceLabel(s.clientType, s.userAgent)) === label,
    );
    if (known) return;
    const when = new Date().toLocaleString('sr-Latn-RS', {
      timeZone: 'Europe/Belgrade',
      weekday: 'short',
      day: 'numeric',
      month: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const link = `${this.config.webAppUrl}/not-me?token=${encodeURIComponent(
      notMeToken(this.config.jwt.refreshSecret, user.id, sessionId),
    )}`;
    const brand = await this.outbox.brand();
    await this.prisma.$transaction(async (tx) => {
      await this.outbox.enqueue(tx, {
        userId: user.id,
        template: 'new_device_sign_in',
        to: user.email,
        email: newDeviceSignInEmail(brand, { device: label, when, notMeLink: link }),
      });
      await this.center.send(tx, {
        userId: user.id,
        category: 'SECURITY',
        template: 'new_device_sign_in',
        title: 'Nova prijava na vaš nalog',
        body: `${label}, ${when}. Ako to niste bili vi, odjavite sve uređaje i promenite lozinku.`,
        href: client === 'admin' ? null : '/profile/security',
      });
    });
  }

  /** The account was locked after too many wrong passwords (ADR 033). */
  private async alertLocked(user: { id: string; email: string }, client: TClient | null) {
    const appUrl = client === 'admin' ? this.config.adminAppUrl : this.config.webAppUrl;
    const brand = await this.outbox.brand();
    await this.prisma.$transaction(async (tx) => {
      await this.outbox.enqueue(tx, {
        userId: user.id,
        template: 'account_locked',
        to: user.email,
        email: accountLockedEmail(brand, {
          minutes: LOCKOUT_MS / 60_000,
          resetLink: `${appUrl}/forgot-password`,
        }),
      });
      await this.center.send(tx, {
        userId: user.id,
        category: 'SECURITY',
        template: 'account_locked',
        title: 'Nalog je privremeno zaključan',
        body: `Posle više pogrešnih lozinki prijava je zaključana na ${LOCKOUT_MS / 60_000} minuta. Ako to niste bili vi, promenite lozinku.`,
        href: '/profile/security',
      });
    });
  }

  /**
   * "Nisam bio ja" (ADR 033): signs out every device of the account and sends a link to choose a
   * new password. Works from the e-mail without being signed in; the link is valid for a week.
   */
  async notMe(token: string, req: Request): Promise<void> {
    const parsed = readNotMeToken(this.config.jwt.refreshSecret, token);
    if (!parsed) throw new AppException('TOKEN_INVALID', HttpStatus.BAD_REQUEST);
    const user = await this.prisma.user.findUnique({ where: { id: parsed.userId } });
    const session = await this.prisma.userSession.findUnique({ where: { id: parsed.sessionId } });
    if (!user || !session || session.userId !== user.id) {
      throw new AppException('TOKEN_INVALID', HttpStatus.BAD_REQUEST);
    }
    await this.sessions.revokeAllForUser(user.id, 'NOT_ME');
    await this.forgotPassword(user.email, session.audience === 'STAFF' ? 'admin' : 'web');
    await this.audit.record({
      action: 'user.not_me',
      entityType: 'User',
      entityId: user.id,
      actorUserId: user.id,
      after: { sessionId: session.id, device: session.deviceLabel },
      request: req,
    });
  }

  /**
   * Always resolves the same way whether or not the email exists (no enumeration). Refused for
   * everyone while an administrator has account sign-up switched off (ADR 033).
   */
  async register(
    input: {
      email: string;
      password: string;
      displayName?: string | undefined;
      legalAcceptances?: LegalAcceptanceItemDto[] | undefined;
    },
    client: TClient | null = null,
  ): Promise<void> {
    if (!(await this.features.isEnabled('accounts.registration'))) {
      throw new AppException('REGISTRATION_CLOSED', HttpStatus.FORBIDDEN);
    }
    // Checked before anything about the address, so the answer never reveals an account (ADR 037).
    const legalRecords = await this.legal.registrationRecords(input.legalAcceptances);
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
            termsVersion:
              legalRecords.length > 0
                ? await this.legal.versionLabel(legalRecords, 'ACCEPTED')
                : TERMS_VERSION,
            customerProfile: { create: { displayName: input.displayName?.trim() || null } },
            roles: { create: { roleId: customerRole.id } },
          },
        });
        await this.legal.writeRegistrationRecords(tx, user.id, legalRecords, clientTypeFor(client));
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
      if (failures >= MAX_FAILED_LOGINS) await this.alertLocked(user, client);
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
    // Never let an alert break the sign-in itself.
    await this.alertNewDevice(user, tokens.sessionId, client).catch((error: unknown) =>
      this.logger.warn(
        `New-device alert failed: ${error instanceof Error ? error.message : error}`,
      ),
    );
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
        await this.center.send(tx, PASSWORD_CHANGED_NOTICE(id));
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
      await this.center.send(tx, PASSWORD_CHANGED_NOTICE(user.id));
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
