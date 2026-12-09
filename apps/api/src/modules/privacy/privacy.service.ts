import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { fromDbDate } from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { dec } from '../catalog/calc/decimal.js';
import type {
  AdminPrivacyRequestDto,
  NotificationPreferencesDto,
  PrivacyRequestDto,
} from './privacy.dto.js';

type TDb = Prisma.TransactionClient;
const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);

const toDto = (r: Prisma.PrivacyRequestGetPayload<object>): PrivacyRequestDto => ({
  id: r.id,
  status: r.status,
  message: r.message,
  decisionNote: r.decisionNote,
  createdAt: r.createdAt.toISOString(),
  decidedAt: r.decidedAt?.toISOString() ?? null,
});

/**
 * Privacy flows (spec §13.4, §18.1, ADR 013): a customer downloads their data, asks for the
 * account to be deleted and sets notification preferences. Deletion is anonymisation: personal
 * and health data go, while orders, payments, fiscal and food-safety records stay as the law
 * requires (retention periods to be confirmed by counsel).
 */
@Injectable()
export class PrivacyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ── Preferences ─────────────────────────────────────────────────────────────

  async preferences(userId: string): Promise<NotificationPreferencesDto> {
    const p = await this.prisma.notificationPreference.findUnique({ where: { userId } });
    return {
      cutoffReminders: p?.cutoffReminders ?? true,
      deliveryUpdates: p?.deliveryUpdates ?? true,
      renewalReminders: p?.renewalReminders ?? true,
      marketing: p?.marketing ?? false,
    };
  }

  async setPreferences(userId: string, dto: NotificationPreferencesDto, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      await tx.notificationPreference.upsert({
        where: { userId },
        create: { userId, ...dto },
        update: dto,
      });
      // Marketing consent is recorded with its time (withdrawal clears it).
      await tx.customerProfile.updateMany({
        where: { userId },
        data: { marketingConsentAt: dto.marketing ? new Date() : null },
      });
      await this.audit.record(
        {
          action: 'privacy.preferences',
          entityType: 'User',
          entityId: userId,
          actorUserId: userId,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.preferences(userId);
  }

  // ── Export ──────────────────────────────────────────────────────────────────

  /** Everything we hold about the customer, in one JSON document (data portability). */
  async export(userId: string): Promise<Record<string, unknown>> {
    const own = await this.exportOne(userId);
    const members = await this.prisma.user.findMany({
      where: { managedById: userId },
      select: { id: true, householdLabel: true },
    });
    if (members.length === 0) return own;
    return {
      ...own,
      household: await Promise.all(
        members.map(async (m) => ({ label: m.householdLabel, ...(await this.exportOne(m.id)) })),
      ),
    };
  }

  private async exportOne(userId: string) {
    const db = this.prisma;
    const user = await db.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        customerProfile: true,
        addresses: { where: { deletedAt: null } },
        allergens: { include: { allergen: true } },
        excludedIngredients: { include: { ingredient: true } },
        nutritionProfile: true,
        bodyMeasurements: { orderBy: { measuredAt: 'asc' } },
        notificationPrefs: true,
        pushDevices: true,
        privacyRequests: true,
        credits: true,
      },
    });
    const orders = await db.order.findMany({
      where: { userId },
      include: { lines: true, events: true },
    });
    const subscriptions = await db.subscription.findMany({
      where: { userId },
      include: {
        days: {
          include: {
            selections: {
              include: { mealSlot: true, recipeVersion: { include: { recipe: true } } },
            },
          },
          orderBy: { localDate: 'asc' },
        },
      },
    });
    const deliveries = await db.deliveryBatch.findMany({ where: { userId } });
    const sessions = await db.userSession.findMany({
      where: { userId },
      select: {
        createdAt: true,
        lastUsedAt: true,
        clientType: true,
        userAgent: true,
        revokedAt: true,
      },
    });
    return {
      exportedAt: new Date().toISOString(),
      account: {
        email: user.email,
        phone: user.phoneE164,
        createdAt: user.createdAt,
        termsVersion: user.termsVersion,
        termsAcceptedAt: user.termsAcceptedAt,
        displayName: user.customerProfile?.displayName ?? null,
        marketingConsentAt: user.customerProfile?.marketingConsentAt ?? null,
        allergenPolicyAcceptedAt: user.customerProfile?.allergenPolicyAcceptedAt ?? null,
      },
      addresses: user.addresses.map((a) => ({
        label: a.label,
        street: a.street,
        houseNumber: a.houseNumber,
        entrance: a.entrance,
        floor: a.floor,
        apartment: a.apartment,
        intercom: a.intercom,
        deliveryNotes: a.deliveryNotes,
        lat: dec(a.lat).toString(),
        lng: dec(a.lng).toString(),
      })),
      allergens: user.allergens.map((a) => a.allergen.label),
      excludedIngredients: user.excludedIngredients.map((e) => e.ingredient.name),
      nutritionProfile: user.nutritionProfile
        ? {
            sex: user.nutritionProfile.sex,
            birthDate: user.nutritionProfile.birthDate.toISOString().slice(0, 10),
            heightCm: user.nutritionProfile.heightCm.toString(),
            dailyActivity: user.nutritionProfile.dailyActivity,
            trainingDaysPerWeek: user.nutritionProfile.trainingDaysPerWeek,
            trainingType: user.nutritionProfile.trainingType,
            goal: user.nutritionProfile.goal,
            pregnantOrBreastfeeding: user.nutritionProfile.pregnantOrBreastfeeding,
            consentVersion: user.nutritionProfile.consentVersion,
            consentedAt: user.nutritionProfile.consentedAt.toISOString(),
          }
        : null,
      bodyMeasurements: user.bodyMeasurements.map((m) => ({
        measuredAt: m.measuredAt.toISOString(),
        weightKg: m.weightKg.toString(),
        heightCm: m.heightCm?.toString() ?? null,
      })),
      notificationPreferences: user.notificationPrefs,
      pushDevices: user.pushDevices.map((d) => ({
        platform: d.platform,
        appVersion: d.appVersion,
        createdAt: d.createdAt,
        lastSeenAt: d.lastSeenAt,
        disabledAt: d.disabledAt,
      })),
      orders: orders.map((o) => ({
        number: o.number,
        status: o.status,
        paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod,
        total: dec(o.totalAmount).toFixed(2),
        createdAt: o.createdAt,
        lines: o.lines.map((l) => ({ label: l.label, amount: dec(l.amount).toFixed(2) })),
        events: o.events.map((e) => ({ type: e.type, at: e.createdAt })),
      })),
      subscriptions: subscriptions.map((s) => ({
        status: s.status,
        deliveryMode: s.deliveryMode,
        startDate: fromDbDate(s.startDate),
        days: s.days.map((d) => ({
          date: fromDbDate(d.localDate),
          status: d.status,
          meals: d.selections.map((x) => ({
            slot: x.mealSlot.label,
            meal: x.recipeVersion?.recipe.name ?? null,
            status: x.status,
          })),
        })),
      })),
      deliveries: deliveries.map((d) => ({
        date: fromDbDate(d.dispatchDate),
        status: d.status,
        deliveredAt: d.deliveredAt,
      })),
      credit: user.credits.map((c) => ({
        amount: dec(c.amount).toFixed(2),
        reason: c.reason,
        at: c.createdAt,
      })),
      privacyRequests: user.privacyRequests.map(toDto),
      sessions,
    };
  }

  // ── Deletion ────────────────────────────────────────────────────────────────

  async myRequests(userId: string) {
    return (
      await this.prisma.privacyRequest.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      })
    ).map(toDto);
  }

  async requestDeletion(userId: string, message: string | undefined, req: Request) {
    const open = await this.prisma.privacyRequest.findFirst({
      where: { userId, status: 'PENDING' },
    });
    if (open) return toDto(open);
    const row = await this.prisma.privacyRequest.create({
      data: { userId, message: message?.trim() || null },
    });
    await this.audit.record({
      action: 'privacy.deletion_requested',
      entityType: 'User',
      entityId: userId,
      actorUserId: userId,
      request: req,
    });
    return toDto(row);
  }

  /** Reasons the account cannot be anonymised yet (active plan, cash still owed). */
  private async blockers(db: TDb, userId: string): Promise<string[]> {
    const out: string[] = [];
    // Household members go with the account (ADR 019): their open items block it too.
    const members = await db.user.findMany({
      where: { managedById: userId },
      select: { id: true, customerProfile: { select: { displayName: true } } },
    });
    for (const m of members) {
      for (const b of await this.blockers(db, m.id))
        out.push(`${m.customerProfile?.displayName ?? 'Član domaćinstva'}: ${b}`);
    }
    if (await db.subscription.count({ where: { userId, status: 'ACTIVE' } }))
      out.push('Aktivan plan (sačekajte poslednju dostavu ili otkažite plan).');
    if (await db.order.count({ where: { userId, paymentStatus: 'COD_PENDING' } }))
      out.push('Pouzeće još nije naplaćeno.');
    if (await db.refund.count({ where: { order: { userId }, status: 'PENDING' } }))
      out.push('Povraćaj novca je u obradi.');
    return out;
  }

  /** Removes personal, health and preference data; orders and money records stay. */
  private async anonymise(tx: TDb, userId: string) {
    await tx.user.update({
      where: { id: userId },
      data: {
        email: `obrisan-${userId}@deleted.invalid`,
        passwordHash: null,
        phoneE164: null,
        phoneVerifiedAt: null,
        status: 'DISABLED',
      },
    });
    await tx.customerProfile.updateMany({
      where: { userId },
      data: { displayName: null, marketingConsentAt: null },
    });
    // Addresses: kept as rows (orders reference them) but emptied and coarsened to ~1 km.
    const addresses = await tx.customerAddress.findMany({ where: { userId } });
    for (const a of addresses) {
      await tx.customerAddress.update({
        where: { id: a.id },
        data: {
          label: null,
          street: 'Obrisano',
          houseNumber: '-',
          postalCode: null,
          entrance: null,
          floor: null,
          apartment: null,
          intercom: null,
          deliveryNotes: null,
          lat: dec(a.lat).toDecimalPlaces(2).toFixed(6),
          lng: dec(a.lng).toDecimalPlaces(2).toFixed(6),
          deletedAt: a.deletedAt ?? new Date(),
        },
      });
    }
    // Health and preference data are not kept.
    await tx.customerAllergen.deleteMany({ where: { userId } });
    await tx.customerExcludedIngredient.deleteMany({ where: { userId } });
    await tx.bodyMeasurement.deleteMany({ where: { userId } });
    await tx.nutritionProfile.deleteMany({ where: { userId } });
    await tx.notificationPreference.deleteMany({ where: { userId } });
    // Phones and their messages (cascade removes the outbox rows).
    await tx.pushDevice.deleteMany({ where: { userId } });
    await tx.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async adminList(
    status?: 'PENDING' | 'COMPLETED' | 'REJECTED',
  ): Promise<AdminPrivacyRequestDto[]> {
    const rows = await this.prisma.privacyRequest.findMany({
      where: status ? { status } : {},
      include: { user: { include: { customerProfile: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const out: AdminPrivacyRequestDto[] = [];
    for (const r of rows) {
      out.push({
        ...toDto(r),
        userId: r.userId,
        email: r.user.email,
        displayName: r.user.customerProfile?.displayName ?? null,
        blockers: r.status === 'PENDING' ? await this.blockers(this.prisma, r.userId) : [],
      });
    }
    return out;
  }

  async complete(id: string, note: string, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const r = await tx.privacyRequest.findUnique({ where: { id } });
      if (!r) throw notFound();
      if (r.status !== 'PENDING')
        throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Zahtev je već obrađen.');
      const blockers = await this.blockers(tx, r.userId);
      if (blockers.length)
        throw new AppException('CONFLICT', HttpStatus.CONFLICT, blockers.join(' '));
      const userId = r.userId;
      const members = await tx.user.findMany({
        where: { managedById: userId },
        select: { id: true },
      });
      for (const target of [userId, ...members.map((m) => m.id)]) await this.anonymise(tx, target);
      await tx.privacyRequest.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          decisionNote: note.trim(),
          decidedById: actorId,
          decidedAt: new Date(),
        },
      });
      await this.audit.record(
        {
          action: 'privacy.anonymised',
          entityType: 'User',
          entityId: userId,
          actorUserId: actorId,
          reason: note,
          request: req,
        },
        tx,
      );
    });
    return this.adminList();
  }

  async reject(id: string, note: string, actorId: string, req: Request) {
    const r = await this.prisma.privacyRequest.findUnique({ where: { id } });
    if (!r) throw notFound();
    if (r.status !== 'PENDING')
      throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Zahtev je već obrađen.');
    await this.prisma.privacyRequest.update({
      where: { id },
      data: {
        status: 'REJECTED',
        decisionNote: note.trim(),
        decidedById: actorId,
        decidedAt: new Date(),
      },
    });
    await this.audit.record({
      action: 'privacy.rejected',
      entityType: 'User',
      entityId: r.userId,
      actorUserId: actorId,
      reason: note,
      request: req,
    });
    return this.adminList();
  }
}
