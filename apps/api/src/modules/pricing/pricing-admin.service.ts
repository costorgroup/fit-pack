import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  CostAssumptionDto,
  CreateCostAssumptionDto,
  DurationDto,
  PackageDto,
  PromotionDto,
  SaveDurationDto,
  SavePackageDto,
  SavePromotionDto,
} from './dto/pricing.dto.js';

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const duplicate = (what: string) =>
  new AppException('CONFLICT', HttpStatus.CONFLICT, `${what} sa ovom šifrom već postoji.`);
const isUnique = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

export const packageInclude = {
  slots: { include: { mealSlot: true }, orderBy: { mealSlot: { sortOrder: 'asc' } } },
} satisfies Prisma.PackageTemplateInclude;

type TPackageRow = Prisma.PackageTemplateGetPayload<{ include: typeof packageInclude }>;

export const toPackageDto = (p: TPackageRow): PackageDto => ({
  id: p.id,
  code: p.code,
  name: p.name,
  description: p.description,
  status: p.status,
  kind: p.kind,
  displayRank: p.displayRank,
  slots: p.slots.map((s) => ({
    mealSlotId: s.mealSlotId,
    code: s.mealSlot.code,
    label: s.mealSlot.label,
    quantity: s.quantity,
  })),
  mealsPerDay: p.slots.reduce((n, s) => n + s.quantity, 0),
});

export const toDurationDto = (d: {
  id: string;
  code: string;
  label: string;
  consumptionDays: number;
  weeks: number | null;
  isTrial: boolean;
  sortOrder: number;
  isActive: boolean;
}): DurationDto => ({
  id: d.id,
  code: d.code,
  label: d.label,
  consumptionDays: d.consumptionDays,
  weeks: d.weeks,
  isTrial: d.isTrial,
  sortOrder: d.sortOrder,
  isActive: d.isActive,
});

const toPromotionDto = (p: Prisma.PromotionGetPayload<object>): PromotionDto => ({
  id: p.id,
  code: p.code,
  name: p.name,
  kind: p.kind,
  value: p.value.toFixed(2),
  maxDiscountAmount: p.maxDiscountAmount?.toFixed(2) ?? null,
  minSubtotal: p.minSubtotal?.toFixed(2) ?? null,
  validFrom: p.validFrom.toISOString(),
  validTo: p.validTo?.toISOString() ?? null,
  isActive: p.isActive,
  firstOrderOnly: p.firstOrderOnly,
  maxRedemptions: p.maxRedemptions,
  perCustomerLimit: p.perCustomerLimit,
});

/** Packages, durations, promotions and cost assumptions — data, not code (spec §8.1). */
@Injectable()
export class PricingAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ── Packages ────────────────────────────────────────────────────────────────

  async packages(): Promise<PackageDto[]> {
    const rows = await this.prisma.packageTemplate.findMany({
      include: packageInclude,
      orderBy: [{ displayRank: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toPackageDto);
  }

  async savePackage(id: string | null, dto: SavePackageDto, actorId: string, req: Request) {
    const slotIds = dto.slots.map((s) => s.mealSlotId);
    if (new Set(slotIds).size !== slotIds.length) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        slots: ['Svaki obrok može biti naveden samo jednom.'],
      });
    }
    if ((await this.prisma.mealSlot.count({ where: { id: { in: slotIds } } })) !== slotIds.length)
      throw notFound();
    try {
      await this.prisma.$transaction(async (tx) => {
        const before = id
          ? await tx.packageTemplate.findUnique({ where: { id }, include: packageInclude })
          : null;
        if (id && !before) throw notFound();
        const data = {
          code: dto.code,
          name: dto.name.trim(),
          description: dto.description.trim(),
          status: dto.status as 'DRAFT' | 'ACTIVE' | 'ARCHIVED',
          kind: dto.kind,
          displayRank: dto.displayRank,
        };
        const saved = id
          ? await tx.packageTemplate.update({ where: { id }, data })
          : await tx.packageTemplate.create({ data });
        // Slot composition defines what prices mean; published prices keep their own audit trail.
        await tx.packageSlot.deleteMany({ where: { packageTemplateId: saved.id } });
        await tx.packageSlot.createMany({
          data: dto.slots.map((s) => ({ packageTemplateId: saved.id, ...s })),
        });
        await this.audit.record(
          {
            action: id ? 'package.update' : 'package.create',
            entityType: 'PackageTemplate',
            entityId: saved.id,
            actorUserId: actorId,
            before: before ? toPackageDto(before) : null,
            after: dto,
            request: req,
          },
          tx,
        );
      });
    } catch (error) {
      if (isUnique(error)) throw duplicate('Paket');
      throw error;
    }
    return this.packages();
  }

  // ── Durations ───────────────────────────────────────────────────────────────

  async durations(): Promise<DurationDto[]> {
    const rows = await this.prisma.planDuration.findMany({
      orderBy: [{ sortOrder: 'asc' }, { consumptionDays: 'asc' }],
    });
    return rows.map(toDurationDto);
  }

  async saveDuration(id: string | null, input: SaveDurationDto, actorId: string, req: Request) {
    // A weekly plan covers whole weeks (ADR 029); its meal days follow 5 or 7 days a week.
    const weeks = input.weeks ?? null;
    const dto = { ...input, weeks, consumptionDays: weeks ? weeks * 7 : input.consumptionDays };
    try {
      const before = id ? await this.prisma.planDuration.findUnique({ where: { id } }) : null;
      if (id && !before) throw notFound();
      if (
        before &&
        (before.consumptionDays !== dto.consumptionDays || before.weeks !== dto.weeks)
      ) {
        const used = await this.prisma.packagePrice.count({ where: { durationId: id! } });
        if (used > 0) {
          throw new AppException(
            'CONFLICT',
            HttpStatus.CONFLICT,
            'Broj dana ili nedelja se ne menja za trajanje koje ima cene. Napravite novo trajanje.',
          );
        }
      }
      const saved = id
        ? await this.prisma.planDuration.update({ where: { id }, data: dto })
        : await this.prisma.planDuration.create({ data: dto });
      await this.audit.record({
        action: id ? 'duration.update' : 'duration.create',
        entityType: 'PlanDuration',
        entityId: saved.id,
        actorUserId: actorId,
        before,
        after: dto,
        request: req,
      });
    } catch (error) {
      if (isUnique(error)) throw duplicate('Trajanje');
      throw error;
    }
    return this.durations();
  }

  // ── Promotions ──────────────────────────────────────────────────────────────

  async promotions(): Promise<PromotionDto[]> {
    const rows = await this.prisma.promotion.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map(toPromotionDto);
  }

  async savePromotion(id: string | null, dto: SavePromotionDto, actorId: string, req: Request) {
    if (dto.kind === 'PERCENT' && Number(dto.value) > 100) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        value: ['Procenat može biti najviše 100.'],
      });
    }
    if (dto.validTo && new Date(dto.validTo) <= new Date(dto.validFrom)) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        validTo: ['Kraj važenja mora biti posle početka.'],
      });
    }
    const data = {
      code: dto.code.toUpperCase(),
      name: dto.name.trim(),
      kind: dto.kind,
      value: dto.value,
      maxDiscountAmount: dto.maxDiscountAmount ?? null,
      minSubtotal: dto.minSubtotal ?? null,
      validFrom: new Date(dto.validFrom),
      validTo: dto.validTo ? new Date(dto.validTo) : null,
      isActive: dto.isActive,
      firstOrderOnly: dto.firstOrderOnly,
      maxRedemptions: dto.maxRedemptions ?? null,
      perCustomerLimit: dto.perCustomerLimit,
    };
    try {
      const before = id ? await this.prisma.promotion.findUnique({ where: { id } }) : null;
      if (id && !before) throw notFound();
      const saved = id
        ? await this.prisma.promotion.update({ where: { id }, data })
        : await this.prisma.promotion.create({ data: { ...data, createdById: actorId } });
      await this.audit.record({
        action: id ? 'promotion.update' : 'promotion.create',
        entityType: 'Promotion',
        entityId: saved.id,
        actorUserId: actorId,
        before: before ? toPromotionDto(before) : null,
        after: dto,
        request: req,
      });
    } catch (error) {
      if (isUnique(error)) throw duplicate('Promocija');
      throw error;
    }
    return this.promotions();
  }

  // ── Cost assumptions (append-only) ──────────────────────────────────────────

  async costAssumptions(kitchenId: string): Promise<CostAssumptionDto[]> {
    const rows = await this.prisma.costAssumptionSet.findMany({
      where: { kitchenId },
      orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
    });
    const now = new Date();
    const current = rows.find((r) => r.effectiveFrom <= now)?.id;
    return rows.map((r) => ({
      id: r.id,
      kitchenId: r.kitchenId,
      effectiveFrom: r.effectiveFrom.toISOString(),
      laborPerMeal: r.laborPerMeal.toFixed(2),
      energyPerMeal: r.energyPerMeal.toFixed(2),
      packingPerMeal: r.packingPerMeal.toFixed(2),
      deliveryCostPerDrop: r.deliveryCostPerDrop.toFixed(2),
      paymentFeePercent: r.paymentFeePercent.toFixed(2),
      wasteAllowancePercent: r.wasteAllowancePercent.toFixed(2),
      overheadPerMeal: r.overheadPerMeal.toFixed(2),
      minContributionMarginPercent: r.minContributionMarginPercent.toFixed(2),
      note: r.note,
      createdAt: r.createdAt.toISOString(),
      isCurrent: r.id === current,
    }));
  }

  async addCostAssumptions(
    kitchenId: string,
    dto: CreateCostAssumptionDto,
    actorId: string,
    req: Request,
  ) {
    if (!(await this.prisma.kitchen.findUnique({ where: { id: kitchenId } }))) throw notFound();
    const effectiveFrom = new Date(dto.effectiveFrom);
    // A minute of tolerance for "now" from the form; history is never rewritten backwards.
    if (effectiveFrom.getTime() < Date.now() - 60_000) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        effectiveFrom: ['Pretpostavke važe od sada ili od budućeg datuma.'],
      });
    }
    const { note, effectiveFrom: _ignored, ...values } = dto;
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.costAssumptionSet.create({
        data: { kitchenId, effectiveFrom, ...values, note: note ?? null, createdById: actorId },
      });
      await this.audit.record(
        {
          action: 'cost_assumptions.create',
          entityType: 'CostAssumptionSet',
          entityId: row.id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.costAssumptions(kitchenId);
  }
}
