import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { staffAccessGrantedEmail, staffInviteEmail } from '@fitpack/emails';
import type { Request } from 'express';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { type Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { SessionService } from '../auth/session.service.js';
import { VERIFICATION_TTL_MS, VerificationService } from '../auth/verification.service.js';
import { EmailOutboxService } from '../email/email-outbox.service.js';
import { type InviteStaffDto, type RoleDto, type StaffMemberDto } from './dto/admin.dto.js';

const SUPER_ADMIN = 'SUPER_ADMIN';

@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionService,
    private readonly verification: VerificationService,
    private readonly outbox: EmailOutboxService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  async roles(): Promise<RoleDto[]> {
    const roles = await this.prisma.role.findMany({
      include: { permissions: { include: { permission: true } } },
      orderBy: { name: 'asc' },
    });
    return roles.map((r) => ({
      code: r.code,
      name: r.name,
      description: r.description,
      isStaff: r.isStaff,
      permissions: r.permissions.map((p) => p.permission.code).sort(),
    }));
  }

  async list(): Promise<StaffMemberDto[]> {
    const users = await this.prisma.user.findMany({
      where: { roles: { some: { role: { isStaff: true } } } },
      include: { roles: { include: { role: true } }, customerProfile: true },
      orderBy: { createdAt: 'asc' },
    });
    return users.map((u) => this.toDto(u));
  }

  private toDto(
    u: Prisma.UserGetPayload<{
      include: { roles: { include: { role: true } }; customerProfile: true };
    }>,
  ): StaffMemberDto {
    return {
      id: u.id,
      email: u.email,
      displayName: u.customerProfile?.displayName ?? null,
      status: u.status,
      roles: u.roles
        .filter((r) => r.role.isStaff)
        .map((r) => r.role.code)
        .sort(),
      invitePending: !u.passwordHash,
      lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
      createdAt: u.createdAt.toISOString(),
    };
  }

  /** Validates requested roles; only a super admin may grant SUPER_ADMIN. */
  private async resolveStaffRoles(actor: TAuthPrincipal, codes: string[]) {
    const unique = [...new Set(codes)];
    const roles = await this.prisma.role.findMany({ where: { code: { in: unique } } });
    if (roles.length !== unique.length || roles.some((r) => !r.isStaff)) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        roleCodes: ['Nepoznata ili nedozvoljena uloga.'],
      });
    }
    if (roles.some((r) => r.code === SUPER_ADMIN) && !actor.roles.includes(SUPER_ADMIN)) {
      throw new AppException(
        'FORBIDDEN',
        HttpStatus.FORBIDDEN,
        'Samo super administrator može dodeliti tu ulogu.',
      );
    }
    return roles;
  }

  async invite(actor: TAuthPrincipal, dto: InviteStaffDto, req: Request): Promise<StaffMemberDto> {
    const roles = await this.resolveStaffRoles(actor, dto.roleCodes);
    const brand = await this.outbox.brand();
    const roleNames = roles.map((r) => r.name);
    const userId = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { email: dto.email },
        include: { roles: { include: { role: true } } },
      });
      if (existing?.roles.some((r) => r.role.isStaff)) {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Ova osoba već ima pristup administraciji.',
        );
      }
      const user =
        existing ??
        (await tx.user.create({
          data: {
            email: dto.email,
            customerProfile: { create: { displayName: dto.displayName?.trim() || null } },
          },
        }));
      await tx.userRole.createMany({
        data: roles.map((r) => ({ userId: user.id, roleId: r.id, grantedById: actor.userId })),
      });
      if (existing?.passwordHash) {
        await this.outbox.enqueue(tx, {
          userId: user.id,
          template: 'staff_access_granted',
          to: user.email,
          email: staffAccessGrantedEmail(brand, {
            link: `${this.config.adminAppUrl}/login`,
            roles: roleNames,
          }),
        });
      } else {
        const issued = await this.verification.issue(tx, user.id, 'STAFF_INVITE');
        await this.outbox.enqueue(tx, {
          userId: user.id,
          template: 'staff_invite',
          to: user.email,
          email: staffInviteEmail(brand, {
            displayName: dto.displayName ?? null,
            link: `${this.config.adminAppUrl}/accept-invite?token=${encodeURIComponent(issued.token)}`,
            roles: roleNames,
            validDays: VERIFICATION_TTL_MS.STAFF_INVITE / 86_400_000,
          }),
        });
      }
      await this.audit.record(
        {
          action: 'staff.invited',
          entityType: 'User',
          entityId: user.id,
          actorUserId: actor.userId,
          after: {
            email: user.email,
            roles: roles.map((r) => r.code),
            existingAccount: !!existing,
          },
          request: req,
        },
        tx,
      );
      return user.id;
    });
    return this.get(userId);
  }

  private async get(userId: string): Promise<StaffMemberDto> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { roles: { include: { role: true } }, customerProfile: true },
    });
    return this.toDto(user);
  }

  private async assertNotLastSuperAdmin(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    const holders = await tx.userRole.findMany({
      where: { role: { code: SUPER_ADMIN }, user: { status: 'ACTIVE' } },
      select: { userId: true },
    });
    const others = new Set(holders.map((h) => h.userId).filter((id) => id !== userId));
    if (holders.some((h) => h.userId === userId) && others.size === 0) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Mora postojati bar jedan aktivni super administrator.',
      );
    }
  }

  async setRoles(
    actor: TAuthPrincipal,
    userId: string,
    codes: string[],
    reason: string,
    req: Request,
  ): Promise<StaffMemberDto> {
    const roles = codes.length ? await this.resolveStaffRoles(actor, codes) : [];
    await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        include: { roles: { include: { role: true } } },
      });
      if (!user) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
      const before = user.roles
        .filter((r) => r.role.isStaff)
        .map((r) => r.role.code)
        .sort();
      const removingSuper =
        before.includes(SUPER_ADMIN) && !roles.some((r) => r.code === SUPER_ADMIN);
      if (removingSuper) {
        if (!actor.roles.includes(SUPER_ADMIN))
          throw new AppException('FORBIDDEN', HttpStatus.FORBIDDEN);
        await this.assertNotLastSuperAdmin(tx, userId);
      }
      await tx.userRole.deleteMany({ where: { userId, role: { isStaff: true } } });
      if (roles.length) {
        await tx.userRole.createMany({
          data: roles.map((r) => ({ userId, roleId: r.id, grantedById: actor.userId })),
        });
      }
      await this.audit.record(
        {
          action: 'staff.roles_changed',
          entityType: 'User',
          entityId: userId,
          actorUserId: actor.userId,
          before: { roles: before },
          after: { roles: roles.map((r) => r.code).sort() },
          reason,
          request: req,
        },
        tx,
      );
    });
    // Permissions are read per request, but end staff sessions so the change is explicit.
    await this.prisma.userSession.updateMany({
      where: { userId, audience: 'STAFF', revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'ROLES_CHANGED' },
    });
    return this.get(userId);
  }

  async setStatus(
    actor: TAuthPrincipal,
    userId: string,
    status: 'ACTIVE' | 'DISABLED',
    reason: string,
    req: Request,
  ): Promise<StaffMemberDto> {
    if (userId === actor.userId) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Ne možete promeniti status sopstvenog naloga.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
      if (status === 'DISABLED') await this.assertNotLastSuperAdmin(tx, userId);
      await tx.user.update({ where: { id: userId }, data: { status } });
      await this.audit.record(
        {
          action: status === 'DISABLED' ? 'user.disabled' : 'user.enabled',
          entityType: 'User',
          entityId: userId,
          actorUserId: actor.userId,
          before: { status: user.status },
          after: { status },
          reason,
          request: req,
        },
        tx,
      );
    });
    if (status === 'DISABLED') await this.sessions.revokeAllForUser(userId, 'USER_DISABLED');
    return this.get(userId);
  }
}
