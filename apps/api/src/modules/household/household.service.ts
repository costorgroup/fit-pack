import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { householdClaimedEmail, householdInviteEmail } from '@fitpack/emails';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { AppException } from '../../common/exceptions/app.exception.js';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { TERMS_VERSION } from '../auth/auth.service.js';
import { PasswordService } from '../auth/password.service.js';
import { VERIFICATION_TTL_MS, VerificationService } from '../auth/verification.service.js';
import { EmailOutboxService } from '../email/email-outbox.service.js';
import { loadPlanDraft } from '../onboarding/plan-draft.js';
import {
  type ClaimHouseholdProfileDto,
  type CopyHouseholdDataDto,
  type HouseholdClaimInfoDto,
  type HouseholdDto,
  type HouseholdPersonDto,
  MAX_HOUSEHOLD_MEMBERS,
  type SaveHouseholdMemberDto,
  type TCopyPart,
} from './dto/household.dto.js';

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const conflict = (message: string) => new AppException('CONFLICT', HttpStatus.CONFLICT, message);
const tokenInvalid = () => new AppException('TOKEN_INVALID', HttpStatus.BAD_REQUEST);
const INVITE = 'HOUSEHOLD_INVITE' as const;

/**
 * People one customer orders for (ADR 019). A member is a managed customer: own address,
 * allergens, plan, calendar and deliveries, no login; the owner acts for it and gets its mail.
 */
@Injectable()
export class HouseholdService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly verification: VerificationService,
    private readonly passwords: PasswordService,
    private readonly outbox: EmailOutboxService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  async overview(ownerId: string): Promise<HouseholdDto> {
    const owner = await this.prisma.user.findUniqueOrThrow({ where: { id: ownerId } });
    if (owner.managedById) throw notFound();
    const members = await this.prisma.user.findMany({
      where: { managedById: ownerId, status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
    });
    const people = await Promise.all(
      [owner, ...members].map((u) => this.person(u.id, u.id === ownerId, u.householdLabel)),
    );
    return { people, maxMembers: MAX_HOUSEHOLD_MEMBERS };
  }

  private async person(
    userId: string,
    isOwner: boolean,
    label: string | null,
  ): Promise<HouseholdPersonDto> {
    const [profile, active, address, draft, invite] = await Promise.all([
      this.prisma.customerProfile.findUnique({ where: { userId } }),
      this.prisma.subscription.count({ where: { userId, status: 'ACTIVE' } }),
      this.prisma.customerAddress.findFirst({
        where: { userId, deletedAt: null },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
        include: { city: true },
      }),
      loadPlanDraft(this.prisma, userId),
      isOwner
        ? null
        : this.prisma.verificationToken.findFirst({
            where: { userId, purpose: INVITE, consumedAt: null, expiresAt: { gt: new Date() } },
            orderBy: { createdAt: 'desc' },
          }),
    ]);
    let readyQuote: HouseholdPersonDto['readyQuote'] = null;
    if (draft.quoteId && profile?.onboardingState === 'COMPLETE') {
      const quote = await this.prisma.quote.findFirst({
        where: { id: draft.quoteId, userId, expiresAt: { gt: new Date() }, order: null },
      });
      if (quote) {
        readyQuote = {
          quoteId: quote.id,
          totalAmount: quote.totalAmount.toFixed(2),
          consumptionDays: quote.consumptionDays,
          expiresAt: quote.expiresAt.toISOString(),
        };
      }
    }
    return {
      id: userId,
      isOwner,
      displayName: profile?.displayName ?? null,
      label,
      onboardingState: profile?.onboardingState ?? 'NOT_STARTED',
      hasActivePlan: active > 0,
      address: address ? `${address.street} ${address.houseNumber}, ${address.city.name}` : null,
      readyQuote,
      allergensDeclared: !!profile?.allergenDeclaration,
      invite: invite?.email
        ? { email: invite.email, expiresAt: invite.expiresAt.toISOString() }
        : null,
    };
  }

  async add(ownerId: string, dto: SaveHouseholdMemberDto, req: Request): Promise<HouseholdDto> {
    const owner = await this.prisma.user.findUniqueOrThrow({ where: { id: ownerId } });
    if (owner.managedById) throw notFound();
    const count = await this.prisma.user.count({
      where: { managedById: ownerId, status: 'ACTIVE' },
    });
    if (count >= MAX_HOUSEHOLD_MEMBERS) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        `Najviše ${MAX_HOUSEHOLD_MEMBERS} osoba u domaćinstvu.`,
      );
    }
    const id = randomUUID();
    await this.prisma.$transaction(async (tx) => {
      const role = await tx.role.findUniqueOrThrow({ where: { code: 'CUSTOMER' } });
      // A member lives in the owner's city unless staff move them (ADR 034).
      const ownerCity = await tx.customerProfile.findUnique({
        where: { userId: ownerId },
        select: { cityId: true },
      });
      await tx.user.create({
        data: {
          id,
          // Never delivered (.invalid): the owner receives the member's e-mails.
          email: `clan-${id}@domacinstvo.invalid`,
          emailVerifiedAt: owner.emailVerifiedAt,
          termsAcceptedAt: owner.termsAcceptedAt,
          termsVersion: owner.termsVersion,
          managedById: ownerId,
          householdLabel: dto.label?.trim() || null,
          customerProfile: {
            create: { displayName: dto.displayName.trim(), cityId: ownerCity?.cityId ?? null },
          },
          roles: { create: { roleId: role.id } },
        },
      });
      if (dto.copy?.length) await this.copyIn(tx, ownerId, ownerId, id, dto.copy, req);
      await this.audit.record(
        {
          action: 'household.member.create',
          entityType: 'User',
          entityId: id,
          actorUserId: ownerId,
          request: req,
        },
        tx,
      );
    });
    return this.overview(ownerId);
  }

  async update(
    ownerId: string,
    memberId: string,
    dto: SaveHouseholdMemberDto,
    req: Request,
  ): Promise<HouseholdDto> {
    await this.member(ownerId, memberId);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: memberId },
        data: { householdLabel: dto.label?.trim() || null },
      });
      await tx.customerProfile.update({
        where: { userId: memberId },
        data: { displayName: dto.displayName.trim() },
      });
      await this.audit.record(
        {
          action: 'household.member.update',
          entityType: 'User',
          entityId: memberId,
          actorUserId: ownerId,
          request: req,
        },
        tx,
      );
    });
    return this.overview(ownerId);
  }

  /**
   * Removes a person from the household. Orders and deliveries stay for the records, so the
   * profile is archived, not deleted; open plans or unpaid orders must finish first.
   */
  async remove(ownerId: string, memberId: string, req: Request): Promise<HouseholdDto> {
    await this.member(ownerId, memberId);
    const open =
      (await this.prisma.subscription.count({ where: { userId: memberId, status: 'ACTIVE' } })) +
      (await this.prisma.order.count({
        where: { userId: memberId, status: 'PENDING_PAYMENT' },
      })) +
      (await this.prisma.order.count({
        where: { userId: memberId, paymentStatus: 'COD_PENDING' },
      }));
    if (open > 0) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Osoba ima aktivan plan ili neplaćenu porudžbinu. Sačekajte kraj plana ili ga otkažite.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: memberId }, data: { status: 'DISABLED' } });
      await tx.verificationToken.updateMany({
        where: { userId: memberId, purpose: INVITE, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      // Body, allergen and preference data are not kept for a removed person.
      await tx.bodyMeasurement.deleteMany({ where: { userId: memberId } });
      await tx.nutritionProfile.deleteMany({ where: { userId: memberId } });
      await tx.customerAllergen.deleteMany({ where: { userId: memberId } });
      await tx.customerExcludedIngredient.deleteMany({ where: { userId: memberId } });
      await this.audit.record(
        {
          action: 'household.member.remove',
          entityType: 'User',
          entityId: memberId,
          actorUserId: ownerId,
          request: req,
        },
        tx,
      );
    });
    return this.overview(ownerId);
  }

  /** Takes over the address, foods to avoid and/or allergens of another person (ADR 020). */
  async copy(ownerId: string, dto: CopyHouseholdDataDto, req: Request): Promise<HouseholdDto> {
    const from = dto.fromPersonId ?? ownerId;
    const to = dto.toPersonId ?? ownerId;
    if (from === to) throw conflict('Izaberite drugu osobu.');
    await this.prisma.$transaction((tx) => this.copyIn(tx, ownerId, from, to, dto.parts, req));
    return this.overview(ownerId);
  }

  private async copyIn(
    tx: Prisma.TransactionClient,
    ownerId: string,
    from: string,
    to: string,
    parts: readonly TCopyPart[],
    req: Request,
  ) {
    const people = await tx.user.findMany({
      where: {
        id: { in: [from, to] },
        status: 'ACTIVE',
        OR: [{ id: ownerId, managedById: null }, { managedById: ownerId }],
      },
      include: { customerProfile: true },
    });
    const source = people.find((p) => p.id === from);
    const target = people.find((p) => p.id === to);
    if (!source || !target) throw notFound();
    const sourceName = source.customerProfile?.displayName ?? 'Ta osoba';
    const copied: TCopyPart[] = [];

    if (parts.includes('ADDRESS')) {
      const address = await tx.customerAddress.findFirst({
        where: { userId: from, deletedAt: null },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      });
      if (!address) throw conflict(`${sourceName} još nema sačuvanu adresu.`);
      const existing = await tx.customerAddress.findMany({
        where: { userId: to, deletedAt: null },
      });
      const same = existing.some(
        (a) =>
          a.cityId === address.cityId &&
          a.street === address.street &&
          a.houseNumber === address.houseNumber &&
          (a.apartment ?? '') === (address.apartment ?? '') &&
          (a.entrance ?? '') === (address.entrance ?? ''),
      );
      if (!same) {
        const {
          id: _id,
          userId: _u,
          createdAt: _c,
          updatedAt: _up,
          deletedAt: _d,
          ...fields
        } = address;
        await tx.customerAddress.create({
          data: { ...fields, userId: to, isDefault: !existing.some((a) => a.isDefault) },
        });
      }
      copied.push('ADDRESS');
    }

    if (parts.includes('FOOD_PREFERENCES')) {
      // A preference, never a safety constraint: merged into what the person already avoids.
      const ingredients = await tx.customerExcludedIngredient.findMany({ where: { userId: from } });
      if (ingredients.length)
        await tx.customerExcludedIngredient.createMany({
          data: ingredients.map((e) => ({
            userId: to,
            ingredientId: e.ingredientId,
            reason: e.reason,
          })),
          skipDuplicates: true,
        });
      copied.push('FOOD_PREFERENCES');
    }

    if (parts.includes('ALLERGENS')) {
      // Only a starting point: the person still answers the allergen question for themselves,
      // and an answer that was already given is never overwritten from someone else.
      if (target.customerProfile?.allergenDeclaration) {
        throw conflict(
          `${target.customerProfile.displayName ?? 'Ova osoba'} je već odgovorila na pitanje o alergenima. Izmene radite u koraku Alergeni.`,
        );
      }
      const allergens = await tx.customerAllergen.findMany({ where: { userId: from } });
      if (allergens.length)
        await tx.customerAllergen.createMany({
          data: allergens.map((a) => ({ userId: to, allergenId: a.allergenId })),
          skipDuplicates: true,
        });
      copied.push('ALLERGENS');
    }

    await this.audit.record(
      {
        action: 'household.copy',
        entityType: 'User',
        entityId: to,
        actorUserId: ownerId,
        after: { fromUserId: from, parts: copied },
        request: req,
      },
      tx,
    );
  }

  /**
   * Invites a member to take over their own profile with a login (ADR 020). The link goes to
   * the given address; claiming it makes that address the member's e-mail.
   */
  async invite(
    ownerId: string,
    memberId: string,
    email: string,
    req: Request,
  ): Promise<HouseholdDto> {
    const member = await this.member(ownerId, memberId);
    const owner = await this.prisma.user.findUniqueOrThrow({
      where: { id: ownerId },
      include: { customerProfile: true },
    });
    if (email === owner.email) throw conflict('Unesite adresu e-pošte te osobe, ne svoju.');
    if (await this.verification.issuedRecently(member.id, INVITE)) {
      throw new AppException(
        'RATE_LIMITED',
        HttpStatus.TOO_MANY_REQUESTS,
        'Poziv je upravo poslat. Novi možete poslati za minut.',
      );
    }
    const profile = await this.prisma.customerProfile.findUnique({ where: { userId: memberId } });
    const brand = await this.outbox.brand();
    await this.prisma.$transaction(async (tx) => {
      const issued = await this.verification.issue(tx, memberId, INVITE, { email });
      // Not tied to the member on purpose: their mail would be redirected to the owner.
      await this.outbox.enqueue(tx, {
        template: 'household_invite',
        to: email,
        email: householdInviteEmail(brand, {
          memberName: profile?.displayName ?? '',
          ownerName: owner.customerProfile?.displayName ?? owner.email,
          link: `${this.config.webAppUrl}/household-claim?token=${encodeURIComponent(issued.token)}`,
          validDays: VERIFICATION_TTL_MS.HOUSEHOLD_INVITE / 86_400_000,
        }),
      });
      await this.audit.record(
        {
          action: 'household.member.invite',
          entityType: 'User',
          entityId: memberId,
          actorUserId: ownerId,
          request: req,
        },
        tx,
      );
    });
    return this.overview(ownerId);
  }

  async cancelInvite(ownerId: string, memberId: string, req: Request): Promise<HouseholdDto> {
    await this.member(ownerId, memberId);
    await this.prisma.$transaction(async (tx) => {
      await tx.verificationToken.updateMany({
        where: { userId: memberId, purpose: INVITE, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      await this.audit.record(
        {
          action: 'household.member.invite_cancel',
          entityType: 'User',
          entityId: memberId,
          actorUserId: ownerId,
          request: req,
        },
        tx,
      );
    });
    return this.overview(ownerId);
  }

  /** Who sent the invitation (shown on the claim page before a password is set). */
  async claimInfo(token: string): Promise<HouseholdClaimInfoDto> {
    const record = await this.verification.peekToken(token, INVITE);
    const member = await this.prisma.user.findUnique({
      where: { id: record.userId },
      include: { customerProfile: true, managedBy: { include: { customerProfile: true } } },
    });
    if (!member?.managedBy || member.status !== 'ACTIVE' || !record.email) throw tokenInvalid();
    return {
      memberName: member.customerProfile?.displayName ?? '',
      ownerName: member.managedBy.customerProfile?.displayName ?? 'Član domaćinstva',
      email: record.email,
      expiresAt: record.expiresAt.toISOString(),
    };
  }

  /**
   * The member becomes an ordinary customer: own login (the invited address, verified by the
   * link), the same id, so plan, calendar, deliveries and history stay with them. The owner
   * stops seeing and managing the profile.
   */
  async claim(dto: ClaimHouseholdProfileDto, req: Request): Promise<void> {
    const record = await this.verification.peekToken(dto.token, INVITE);
    const passwordHash = await this.passwords.hash(dto.password);
    const brand = await this.outbox.brand();
    try {
      await this.prisma.$transaction(async (tx) => {
        const memberId = await this.verification.consumeToken(tx, dto.token, INVITE);
        const member = await tx.user.findUnique({
          where: { id: memberId },
          include: { customerProfile: true, managedBy: { include: { customerProfile: true } } },
        });
        if (!member?.managedBy || member.status !== 'ACTIVE' || !record.email) throw tokenInvalid();
        if (await tx.user.findUnique({ where: { email: record.email } })) throw taken(member);
        const now = new Date();
        await tx.user.update({
          where: { id: memberId },
          data: {
            email: record.email,
            passwordHash,
            emailVerifiedAt: now,
            managedById: null,
            householdLabel: null,
            termsAcceptedAt: now,
            termsVersion: TERMS_VERSION,
            failedLoginCount: 0,
            lockedUntil: null,
          },
        });
        await tx.verificationToken.updateMany({
          where: { userId: memberId, purpose: INVITE, consumedAt: null },
          data: { consumedAt: now },
        });
        await this.outbox.enqueue(tx, {
          userId: member.managedBy.id,
          template: 'household_claimed',
          to: member.managedBy.email,
          email: householdClaimedEmail(brand, {
            ownerName: member.managedBy.customerProfile?.displayName ?? null,
            memberName: member.customerProfile?.displayName ?? 'Član domaćinstva',
          }),
        });
        await this.audit.record(
          {
            action: 'household.member.claimed',
            entityType: 'User',
            entityId: memberId,
            actorUserId: memberId,
            before: { managedById: member.managedBy.id },
            after: { managedById: null },
            request: req,
          },
          tx,
        );
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw taken(null);
      }
      throw error;
    }
  }

  private async member(ownerId: string, memberId: string) {
    const member = await this.prisma.user.findFirst({
      where: { id: memberId, managedById: ownerId, status: 'ACTIVE' },
    });
    if (!member) throw notFound();
    return member;
  }
}

const taken = (
  member: { managedBy: { customerProfile: { displayName: string | null } | null } | null } | null,
) =>
  conflict(
    `Ova adresa e-pošte već ima nalog. Zamolite ${member?.managedBy?.customerProfile?.displayName ?? 'osobu koja vas je pozvala'} da pošalje poziv na drugu adresu.`,
  );
