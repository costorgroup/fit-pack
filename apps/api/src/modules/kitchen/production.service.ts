import { randomInt } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { Clock } from '../../common/time/clock.js';
import {
  fromDbDate,
  addDays,
  localDateOf,
  localTimeToInstant,
  toDbDate,
  type TLocalDate,
} from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { dec, roundMoney, type TDec, ZERO } from '../catalog/calc/decimal.js';
import { loadCustomerSafetyProfile, loadRecipeSafety } from '../menus/safety-data.js';
import { ScheduleService } from '../subscriptions/schedule.service.js';
import { newUnitCode } from './calc/code39.js';
import { DemandService, type TDemandSelection } from './demand.service.js';
import type {
  BatchDto,
  BlockedSelectionDto,
  CompleteBatchDto,
  NeedDto,
  ProductionLineDto,
  ProductionPlanDto,
  ProductionPreviewDto,
  QualityCheckInputDto,
} from './dto/kitchen.dto.js';
import { issueLabel } from './calc/requirements.js';
import { needKey, portionNeeds, type TNeed } from './needs.js';
import { StockService } from './stock.service.js';
import { type TPortionTier } from '../catalog/calc/calorie-levels.js';

type TDb = Prisma.TransactionClient;
type TTier = TPortionTier;

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const TX = { timeout: 60_000, maxWait: 10_000 } as const;

/** Checked when no recipe step names one (spec §12.4: every batch has a recorded check). */
export const DEFAULT_QC_CHECK = 'Završna provera: izgled, miris, temperatura jezgra i hlađenje';

/** Snapshot of one included selection, frozen at lock (packing reads it, not live data). */
export type TSnapshotSelection = {
  selectionId: string;
  consumptionDayId: string;
  consumptionDate: TLocalDate;
  subscriptionId: string;
  userId: string;
  windowTemplateId: string;
  deliveryDate: TLocalDate;
  recipeVersionId: string;
  portionTier: TTier;
  quantity: number;
};

const batchInclude = {
  recipeVersion: { include: { recipe: true, steps: { orderBy: { sequence: 'asc' } } } },
  requirements: { orderBy: { name: 'asc' } },
  reservations: true,
  movements: { where: { type: 'CONSUME' } },
  checks: { orderBy: { recordedAt: 'asc' } },
  _count: { select: { units: true } },
} satisfies Prisma.ProductionBatchInclude;

type TBatchRow = Prisma.ProductionBatchGetPayload<{ include: typeof batchInclude }>;

const lineKey = (recipeVersionId: string, tier: TTier) => `${recipeVersionId}|${tier}`;

const requiredChecks = (batch: Pick<TBatchRow, 'recipeVersion'>) => {
  const fromSteps = batch.recipeVersion.steps.flatMap((s) =>
    s.qualityCheck ? [s.qualityCheck] : [],
  );
  return fromSteps.length > 0 ? [...new Set(fromSteps)] : [DEFAULT_QC_CHECK];
};

/** Requirement coverage: reserved (active) + already consumed from lots, per item. */
const coverage = (batch: TBatchRow) =>
  batch.requirements.map((r) => {
    const item = { ingredientId: r.ingredientId, packagingSkuId: r.packagingSkuId };
    return { requirement: r, item, key: needKey(item) };
  });

/**
 * Production planning and execution (spec §12.1, §12.4, ADR 011). A plan is locked per
 * kitchen and dispatch date; each recipe version × portion tier becomes one batch with frozen
 * requirements, FEFO reservations, an append-only QC record and exact-lot consumption.
 * Packing turns every selected meal into labelled physical units in their customer's box.
 */
@Injectable()
export class ProductionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly demand: DemandService,
    private readonly stock: StockService,
    private readonly schedule: ScheduleService,
    private readonly clock: Clock,
  ) {}

  // ── Preview ─────────────────────────────────────────────────────────────────

  private blockedReason = (s: TDemandSelection): string | null => {
    if (s.dayStatus === 'SCHEDULED') return 'Rok za izbor obroka još nije prošao.';
    if (s.productionBatchId) return null;
    if (s.selectionStatus !== 'SELECTED' || !s.recipeVersionId) {
      return s.selectionReason ?? 'Obrok nije izabran.';
    }
    return null;
  };

  /** Selections whose customer allergens or holding validation make them unsafe right now. */
  private async safetyBlocks(db: TDb, kitchenId: string, selections: readonly TDemandSelection[]) {
    const selected = selections.filter((s) => s.recipeVersionId && !s.productionBatchId);
    const safety = await loadRecipeSafety(
      db,
      selected.map((s) => s.recipeVersionId!),
      kitchenId,
    );
    const blocks = new Map<string, string>();
    const profiles = new Map<string, readonly string[]>();
    for (const s of selected) {
      if (!profiles.has(s.userId)) {
        profiles.set(s.userId, (await loadCustomerSafetyProfile(db, s.userId)).allergenCodes);
      }
      const info = safety.get(s.recipeVersionId!);
      const allergens = profiles.get(s.userId)!;
      if (!info?.allergens) {
        blocks.set(s.selectionId, 'Nedostaju odobreni podaci o alergenima recepta.');
      } else if (
        allergens.some(
          (a) =>
            info.allergens!.contains.includes(a) ||
            info.allergens!.mayContain.includes(a) ||
            info.allergens!.crossContact.includes(a),
        )
      ) {
        blocks.set(s.selectionId, 'Obrok sadrži alergen kupca — potrebna je odluka osoblja.');
      } else if (info.holdingHours === null) {
        blocks.set(s.selectionId, 'Rok trajanja recepta nije validiran u ovoj kuhinji.');
      }
    }
    return blocks;
  }

  private lines(selections: readonly TDemandSelection[]) {
    const lines = new Map<string, ProductionLineDto>();
    for (const s of selections) {
      if (!s.recipeVersionId) continue;
      const key = lineKey(s.recipeVersionId, s.portionTier);
      const line = lines.get(key) ?? {
        recipeVersionId: s.recipeVersionId,
        recipeName: s.recipeName ?? '?',
        portionTier: s.portionTier,
        portions: 0,
        slots: [],
      };
      line.portions += s.quantity;
      if (!line.slots.includes(s.slotLabel)) line.slots.push(s.slotLabel);
      lines.set(key, line);
    }
    return [...lines.values()].sort(
      (a, b) =>
        a.recipeName.localeCompare(b.recipeName, 'sr') ||
        a.portionTier.localeCompare(b.portionTier),
    );
  }

  private async aggregateNeeds(db: TDb, lines: readonly ProductionLineDto[]) {
    const needs = new Map<string, TNeed>();
    const issues: string[] = [];
    for (const line of lines) {
      const r = await portionNeeds(
        db,
        line.recipeVersionId,
        line.portionTier as TTier,
        line.portions,
      );
      for (const n of r.needs) {
        const current = needs.get(needKey(n));
        needs.set(
          needKey(n),
          current ? { ...current, quantity: current.quantity.plus(n.quantity) } : n,
        );
      }
      for (const issue of r.issues) issues.push(`${line.recipeName} — ${issueLabel(issue)}`);
    }
    return { needs: [...needs.values()], issues };
  }

  private async needsWithStock(
    db: TDb,
    kitchenId: string,
    needs: readonly TNeed[],
    date: TLocalDate,
  ) {
    const out: NeedDto[] = [];
    for (const n of needs) {
      const lots = await this.stock.usableLots(db, kitchenId, n);
      const available = lots
        .filter((l) => l.expiryDate === null || l.expiryDate >= date)
        .reduce((acc, l) => acc.plus(l.available.gt(0) ? l.available : ZERO), ZERO);
      const shortage = n.quantity.minus(available);
      out.push({
        ingredientId: n.ingredientId,
        packagingSkuId: n.packagingSkuId,
        name: n.name,
        canonicalUnit: n.canonicalUnit,
        required: n.quantity.toFixed(4),
        available: available.toFixed(4),
        shortage: (shortage.gt(0) ? shortage : ZERO).toFixed(4),
      });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name, 'sr'));
  }

  async preview(kitchenId: string, date: TLocalDate): Promise<ProductionPreviewDto> {
    if (!(await this.prisma.kitchen.findUnique({ where: { id: kitchenId } }))) throw notFound();
    const plan = await this.prisma.productionPlan.findUnique({
      where: { kitchenId_productionDate: { kitchenId, productionDate: toDbDate(date) } },
    });
    const selections = await this.demand.dispatch(this.prisma, kitchenId, date);
    const pending = plan ? selections.filter((s) => s.productionBatchId) : selections;
    const safety = plan
      ? new Map<string, string>()
      : await this.safetyBlocks(this.prisma, kitchenId, selections);
    const blocked: BlockedSelectionDto[] = [];
    for (const s of selections) {
      const reason = this.blockedReason(s) ?? (plan ? null : (safety.get(s.selectionId) ?? null));
      if (!reason || s.dayStatus === 'SCHEDULED') continue;
      blocked.push({
        consumptionDayId: s.consumptionDayId,
        subscriptionId: s.subscriptionId,
        date: s.consumptionDate,
        customer: s.orderNumber,
        slotLabel: s.slotLabel,
        status: safety.has(s.selectionId) ? 'SAFETY_REVIEW' : s.selectionStatus,
        reason,
      });
    }
    const notLocked = new Set(
      selections.filter((s) => s.dayStatus === 'SCHEDULED').map((s) => s.consumptionDayId),
    ).size;
    const lines = this.lines(
      pending.filter((s) => s.selectionStatus === 'SELECTED' || s.productionBatchId),
    );
    const { needs, issues } = await this.aggregateNeeds(this.prisma, lines);
    return {
      kitchenId,
      date,
      planId: plan?.id ?? null,
      dayCount: new Set(selections.map((s) => s.consumptionDayId)).size,
      notLocked,
      blocked,
      lines,
      needs: await this.needsWithStock(this.prisma, kitchenId, needs, date),
      issues,
      canLock:
        !plan && notLocked === 0 && blocked.length === 0 && lines.length > 0 && issues.length === 0,
    };
  }

  // ── Lock ────────────────────────────────────────────────────────────────────

  /**
   * Freezes the dispatch date: batches per recipe × tier, requirements, cost estimate,
   * selections linked to their batch, days IN_PRODUCTION with one CONSUME entitlement each,
   * and FEFO reservations (shortages stay visible for procurement).
   */
  async lock(kitchenId: string, date: TLocalDate, actorId: string, req: Request) {
    if (date < localDateOf(this.clock.now())) {
      throw new AppException(
        'PRODUCTION_BLOCKED',
        HttpStatus.UNPROCESSABLE_ENTITY,
        'Datum proizvodnje je prošao.',
      );
    }
    const planId = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`production:${kitchenId}:${date}`}))`;
      const existing = await tx.productionPlan.findUnique({
        where: { kitchenId_productionDate: { kitchenId, productionDate: toDbDate(date) } },
      });
      if (existing) {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Proizvodnja za ovaj datum je već zaključana.',
        );
      }
      // Lock every subscription in the demand (sorted: no deadlocks), then re-read it.
      const first = await this.demand.dispatch(tx, kitchenId, date);
      for (const id of [...new Set(first.map((s) => s.subscriptionId))].sort()) {
        await this.schedule.lockSubscription(tx, id);
      }
      const selections = (await this.demand.dispatch(tx, kitchenId, date)).filter(
        (s) => !s.productionBatchId,
      );
      const safety = await this.safetyBlocks(tx, kitchenId, selections);
      const problems = selections.flatMap((s) => {
        const reason = this.blockedReason(s) ?? safety.get(s.selectionId);
        return reason ? [`${s.orderNumber} ${s.consumptionDate} ${s.slotLabel}: ${reason}`] : [];
      });
      if (problems.length > 0) {
        throw new AppException(
          'PRODUCTION_BLOCKED',
          HttpStatus.UNPROCESSABLE_ENTITY,
          `Proizvodnja ne može da se zaključa: ${problems.slice(0, 5).join('; ')}${problems.length > 5 ? ' …' : ''}`,
        );
      }
      if (selections.length === 0) {
        throw new AppException(
          'PRODUCTION_BLOCKED',
          HttpStatus.UNPROCESSABLE_ENTITY,
          'Nema obroka za ovaj datum.',
        );
      }

      const snapshot: TSnapshotSelection[] = selections.map((s) => ({
        selectionId: s.selectionId,
        consumptionDayId: s.consumptionDayId,
        consumptionDate: s.consumptionDate,
        subscriptionId: s.subscriptionId,
        userId: s.userId,
        windowTemplateId: s.windowTemplateId,
        deliveryDate: s.deliveryDate,
        recipeVersionId: s.recipeVersionId!,
        portionTier: s.portionTier,
        quantity: s.quantity,
      }));
      const plan = await tx.productionPlan.create({
        data: {
          kitchenId,
          productionDate: toDbDate(date),
          lockedById: actorId,
          demandSnapshot: { selections: snapshot } as unknown as Prisma.InputJsonValue,
        },
      });

      const lines = this.lines(selections);
      const suffix = Array.from(
        { length: 3 },
        () => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[randomInt(32)],
      ).join('');
      for (const [index, line] of lines.entries()) {
        const tier = line.portionTier as TTier;
        const r = await portionNeeds(tx, line.recipeVersionId, tier, line.portions);
        if (r.issues.length > 0) {
          throw new AppException(
            'PRODUCTION_BLOCKED',
            HttpStatus.UNPROCESSABLE_ENTITY,
            `${line.recipeName}: količine ne mogu da se izračunaju (${r.issues.map(issueLabel).join(', ')}).`,
          );
        }
        const batch = await tx.productionBatch.create({
          data: {
            code: `B${date.slice(2).replaceAll('-', '')}-${suffix}-${String(index + 1).padStart(2, '0')}`,
            planId: plan.id,
            kitchenId,
            recipeVersionId: line.recipeVersionId,
            portionTier: tier,
            plannedPortions: line.portions,
            estimatedMaterialCost: r.estimatedCost?.toFixed(2) ?? null,
          },
        });
        for (const need of r.needs) {
          if (need.quantity.lte(0)) continue;
          await tx.productionRequirement.create({
            data: {
              productionBatchId: batch.id,
              ingredientId: need.ingredientId,
              packagingSkuId: need.packagingSkuId,
              name: need.name,
              canonicalUnit: need.canonicalUnit,
              requiredQuantity: need.quantity.toFixed(4),
            },
          });
          await this.stock.reserve(tx, kitchenId, need, need.quantity, batch.id, date);
        }
        await tx.mealSelection.updateMany({
          where: {
            id: {
              in: selections
                .filter((s) => s.recipeVersionId === line.recipeVersionId && s.portionTier === tier)
                .map((s) => s.selectionId),
            },
          },
          data: { productionBatchId: batch.id, version: { increment: 1 } },
        });
      }

      // Days enter production; the entitlement is consumed once per day (unique index).
      const dayIds = [...new Set(selections.map((s) => s.consumptionDayId))];
      const days = await tx.consumptionDay.findMany({ where: { id: { in: dayIds } } });
      for (const day of days) {
        if (day.status === 'LOCKED') {
          await tx.consumptionDay.update({
            where: { id: day.id },
            data: { status: 'IN_PRODUCTION', version: { increment: 1 } },
          });
        }
        const consumed = await tx.entitlementEntry.findFirst({
          where: { consumptionDayId: day.id, type: 'CONSUME' },
        });
        if (!consumed) {
          await tx.entitlementEntry.create({
            data: {
              subscriptionId: day.subscriptionId,
              consumptionDayId: day.id,
              type: 'CONSUME',
              quantity: 0,
              reason: `Proizvodnja ${date}`,
              actorUserId: actorId,
            },
          });
        }
      }

      await this.audit.record(
        {
          action: 'production.lock',
          entityType: 'ProductionPlan',
          entityId: plan.id,
          actorUserId: actorId,
          after: { kitchenId, date, selections: selections.length, batches: lines.length },
          request: req,
        },
        tx,
      );
      return plan.id;
    }, TX);
    return this.planById(planId);
  }

  // ── Views ───────────────────────────────────────────────────────────────────

  /** Batch view without coverage (filled in by `withCoverage`). */
  private toBatch(b: TBatchRow): BatchDto {
    return {
      id: b.id,
      code: b.code,
      recipeVersionId: b.recipeVersionId,
      recipeName: b.recipeVersion.recipe.name,
      portionTier: b.portionTier,
      plannedPortions: b.plannedPortions,
      producedPortions: b.producedPortions,
      wastedPortions: b.wastedPortions,
      status: b.status,
      estimatedMaterialCost: b.estimatedMaterialCost?.toFixed(2) ?? null,
      actualMaterialCost: b.actualMaterialCost?.toFixed(2) ?? null,
      useByAt: b.useByAt?.toISOString() ?? null,
      fullyCovered: false,
      requiredChecks: requiredChecks(b),
      checks: b.checks.map((c) => ({
        checkName: c.checkName,
        result: c.result,
        measurement: c.measurement,
        correctiveAction: c.correctiveAction,
        recordedAt: c.recordedAt.toISOString(),
      })),
      requirements: [],
      steps: b.recipeVersion.steps.map((s) => s.instruction),
      rejectedReason: b.rejectedReason,
      unitCount: b._count.units,
    };
  }

  /** Reserved and consumed quantity per requirement (lots resolved to their item). */
  private async withCoverage(db: TDb, rows: TBatchRow[]): Promise<BatchDto[]> {
    const lotIds = [
      ...new Set(rows.flatMap((b) => [...b.reservations, ...b.movements].map((x) => x.lotId))),
    ];
    const lots = await db.stockLot.findMany({
      where: { id: { in: lotIds } },
      select: { id: true, ingredientId: true, packagingSkuId: true },
    });
    const keyOf = new Map(lots.map((l) => [l.id, needKey(l)]));
    return rows.map((b) => {
      const dto = this.toBatch(b);
      const reserved = new Map<string, TDec>();
      const consumed = new Map<string, TDec>();
      for (const r of b.reservations.filter((x) => x.status === 'ACTIVE')) {
        const k = keyOf.get(r.lotId)!;
        reserved.set(k, (reserved.get(k) ?? ZERO).plus(dec(r.quantity)));
      }
      for (const m of b.movements) {
        const k = keyOf.get(m.lotId)!;
        consumed.set(k, (consumed.get(k) ?? ZERO).plus(dec(m.quantity).neg()));
      }
      let covered = true;
      dto.requirements = coverage(b).map(({ requirement: r, key }) => {
        const res = reserved.get(key) ?? ZERO;
        const con = consumed.get(key) ?? ZERO;
        if (res.plus(con).lt(dec(r.requiredQuantity))) covered = false;
        return {
          name: r.name,
          canonicalUnit: r.canonicalUnit,
          required: dec(r.requiredQuantity).toFixed(4),
          reserved: res.toFixed(4),
          consumed: con.toFixed(4),
        };
      });
      dto.fullyCovered = covered;
      return dto;
    });
  }

  private async loadBatches(db: TDb, where: Prisma.ProductionBatchWhereInput) {
    const rows = await db.productionBatch.findMany({
      where,
      include: batchInclude,
      orderBy: { code: 'asc' },
    });
    return this.withCoverage(db, rows);
  }

  async planById(planId: string): Promise<ProductionPlanDto> {
    const plan = await this.prisma.productionPlan.findUnique({ where: { id: planId } });
    if (!plan) throw notFound();
    return {
      id: plan.id,
      kitchenId: plan.kitchenId,
      date: fromDbDate(plan.productionDate),
      lockedAt: plan.lockedAt.toISOString(),
      batches: await this.loadBatches(this.prisma, { planId }),
    };
  }

  async plan(kitchenId: string, date: TLocalDate): Promise<ProductionPlanDto | null> {
    const plan = await this.prisma.productionPlan.findUnique({
      where: { kitchenId_productionDate: { kitchenId, productionDate: toDbDate(date) } },
    });
    return plan ? this.planById(plan.id) : null;
  }

  async batch(id: string): Promise<BatchDto> {
    const [dto] = await this.loadBatches(this.prisma, { id });
    if (!dto) throw notFound();
    return dto;
  }

  // ── Batch lifecycle ────────────────────────────────────────────────────────

  private async lockBatch(tx: TDb, id: string) {
    await tx.$queryRaw`SELECT "id" FROM "production_batch" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const batch = await tx.productionBatch.findUnique({
      where: { id },
      include: { ...batchInclude, plan: true },
    });
    if (!batch) throw notFound();
    return batch;
  }

  private assertStatus(batch: { status: string }, allowed: readonly string[]) {
    if (!allowed.includes(batch.status)) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        `Serija je u statusu ${batch.status}; ova radnja nije moguća.`,
      );
    }
  }

  /** Tops up reservations of a planned batch after stock arrived (FEFO). */
  private async topUp(tx: TDb, batch: TBatchRow & { plan: { productionDate: Date } }) {
    const [dto] = await this.withCoverage(tx, [batch]);
    let missing = ZERO;
    for (const [i, { requirement: r, item }] of coverage(batch).entries()) {
      const row = dto!.requirements[i]!;
      const gap = dec(r.requiredQuantity).minus(dec(row.reserved)).minus(dec(row.consumed));
      if (gap.lte(0)) continue;
      const need: TNeed = { ...item, name: r.name, canonicalUnit: r.canonicalUnit, quantity: gap };
      missing = missing.plus(
        await this.stock.reserve(
          tx,
          batch.kitchenId,
          need,
          gap,
          batch.id,
          fromDbDate(batch.plan.productionDate),
        ),
      );
    }
    return missing;
  }

  async reserve(id: string, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const batch = await this.lockBatch(tx, id);
      this.assertStatus(batch, ['PLANNED']);
      await this.topUp(tx, batch);
      await this.audit.record(
        {
          action: 'production.reserve',
          entityType: 'ProductionBatch',
          entityId: id,
          actorUserId: actorId,
          request: req,
        },
        tx,
      );
    }, TX);
    return this.batch(id);
  }

  private async holdingHours(tx: TDb, batch: { kitchenId: string; recipeVersionId: string }) {
    const capability = await tx.recipeKitchenCapability.findFirst({
      where: {
        kitchenId: batch.kitchenId,
        recipeVersionId: batch.recipeVersionId,
        revokedAt: null,
      },
      orderBy: { validatedAt: 'desc' },
    });
    if (!capability) {
      throw new AppException(
        'PRODUCTION_BLOCKED',
        HttpStatus.UNPROCESSABLE_ENTITY,
        'Rok trajanja recepta nije validiran u ovoj kuhinji.',
      );
    }
    return capability.validatedHoldingHours;
  }

  /** End (local midnight after) of the latest consumption day served by the batch. */
  private async latestConsumptionEnd(tx: TDb, batchId: string) {
    const days = await tx.consumptionDay.findMany({
      where: { selections: { some: { productionBatchId: batchId } } },
      select: { localDate: true },
    });
    const latest = days
      .map((d) => fromDbDate(d.localDate))
      .sort()
      .pop();
    return latest ? { date: latest, end: localTimeToInstant(addDays(latest, 1)) } : null;
  }

  /**
   * Food-safety timing (ADR 011): validated holding hours run from the end of production to
   * the latest consumption, so a meal must never be labelled with a use-by before the end of
   * its consumption day. Producing too early is refused instead of shortening the margin.
   */
  private async assertHoldingCovers(
    tx: TDb,
    batch: { id: string; kitchenId: string; recipeVersionId: string },
    from: Date,
  ) {
    const hours = await this.holdingHours(tx, batch);
    const latest = await this.latestConsumptionEnd(tx, batch.id);
    const useBy = new Date(from.getTime() + hours * 3_600_000);
    if (latest && useBy < latest.end) {
      const earliest = new Date(latest.end.getTime() - hours * 3_600_000);
      throw new AppException(
        'PRODUCTION_BLOCKED',
        HttpStatus.UNPROCESSABLE_ENTITY,
        `Prerano: validiran rok je ${hours} h, a obrok je za ${latest.date.slice(8)}.${latest.date.slice(5, 7)}.${latest.date.slice(0, 4)}. Serija sme da počne najranije ${earliest.toLocaleString('sr-Latn-RS', { timeZone: 'Europe/Belgrade', dateStyle: 'short', timeStyle: 'short' })}.`,
      );
    }
    return useBy;
  }

  /** Start = issue: every requirement must be reserved; lots are consumed exactly. */
  async start(id: string, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const batch = await this.lockBatch(tx, id);
      this.assertStatus(batch, ['PLANNED']);
      const now = this.clock.now();
      await this.assertHoldingCovers(tx, batch, now);
      const missing = await this.topUp(tx, batch);
      if (missing.gt(0)) {
        throw new AppException(
          'STOCK_SHORTAGE',
          HttpStatus.CONFLICT,
          'Nema dovoljno zaliha za sve sastojke serije. Primite robu ili prilagodite zalihe.',
        );
      }
      const cost = await this.stock.consumeReservations(tx, batch.kitchenId, id, actorId);
      await tx.productionBatch.update({
        where: { id },
        data: {
          status: 'IN_PROGRESS',
          startedAt: now,
          actualMaterialCost: cost.toFixed(2),
          version: { increment: 1 },
        },
      });
      await this.audit.record(
        {
          action: 'production.start',
          entityType: 'ProductionBatch',
          entityId: id,
          actorUserId: actorId,
          after: { actualMaterialCost: cost.toFixed(2) },
          request: req,
        },
        tx,
      );
    }, TX);
    return this.batch(id);
  }

  async complete(id: string, dto: CompleteBatchDto, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const batch = await this.lockBatch(tx, id);
      this.assertStatus(batch, ['IN_PROGRESS']);
      if (dto.producedPortions < batch.plannedPortions) {
        throw new AppException(
          'PRODUCTION_BLOCKED',
          HttpStatus.UNPROCESSABLE_ENTITY,
          `Potrebno je ${batch.plannedPortions} porcija; ispravne porcije ne smeju biti manje od plana.`,
        );
      }
      const completedAt = this.clock.now();
      const useByAt = await this.assertHoldingCovers(tx, batch, completedAt);
      await tx.productionBatch.update({
        where: { id },
        data: {
          status: 'QC_PENDING',
          producedPortions: dto.producedPortions,
          wastedPortions: dto.wastedPortions,
          completedAt,
          useByAt,
          version: { increment: 1 },
        },
      });
      await this.audit.record(
        {
          action: 'production.complete',
          entityType: 'ProductionBatch',
          entityId: id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
    }, TX);
    return this.batch(id);
  }

  async recordCheck(id: string, dto: QualityCheckInputDto, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const batch = await this.lockBatch(tx, id);
      this.assertStatus(batch, ['IN_PROGRESS', 'QC_PENDING']);
      if (dto.result === 'FAIL' && !dto.correctiveAction?.trim()) {
        throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
          correctiveAction: ['Za neuspešnu proveru upišite korektivnu radnju.'],
        });
      }
      await tx.productionQualityCheck.create({
        data: {
          productionBatchId: id,
          checkName: dto.checkName.trim(),
          result: dto.result,
          measurement: dto.measurement?.trim() || null,
          correctiveAction: dto.correctiveAction?.trim() || null,
          recordedById: actorId,
        },
      });
      await this.audit.record(
        {
          action: 'production.qc',
          entityType: 'ProductionBatch',
          entityId: id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
    }, TX);
    return this.batch(id);
  }

  /** Release for packing: the latest record of every required check must be PASS. */
  async approve(id: string, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const batch = await this.lockBatch(tx, id);
      this.assertStatus(batch, ['QC_PENDING']);
      const latest = new Map<string, string>();
      for (const c of batch.checks) latest.set(c.checkName, c.result);
      const missing = requiredChecks(batch).filter((name) => latest.get(name) !== 'PASS');
      if (missing.length > 0) {
        throw new AppException(
          'QC_INCOMPLETE',
          HttpStatus.UNPROCESSABLE_ENTITY,
          `Nedostaju uspešne provere: ${missing.join('; ')}.`,
        );
      }
      await tx.productionBatch.update({
        where: { id },
        data: {
          status: 'APPROVED_FOR_PACKING',
          approvedAt: new Date(),
          approvedById: actorId,
          version: { increment: 1 },
        },
      });
      await this.audit.record(
        {
          action: 'production.approve',
          entityType: 'ProductionBatch',
          entityId: id,
          actorUserId: actorId,
          request: req,
        },
        tx,
      );
    }, TX);
    return this.batch(id);
  }

  /**
   * Rejects a batch: reservations are released, nothing is packed from it and every affected
   * meal goes to staff review (never silently replaced).
   */
  async reject(id: string, reason: string, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const batch = await this.lockBatch(tx, id);
      this.assertStatus(batch, ['PLANNED', 'IN_PROGRESS', 'QC_PENDING', 'APPROVED_FOR_PACKING']);
      await this.stock.releaseReservations(tx, id);
      await tx.productionBatch.update({
        where: { id },
        data: { status: 'REJECTED', rejectedReason: reason.trim(), version: { increment: 1 } },
      });
      const selections = await tx.mealSelection.findMany({
        where: { productionBatchId: id },
        include: { consumptionDay: true },
      });
      await tx.mealSelection.updateMany({
        where: { productionBatchId: id },
        data: {
          status: 'SAFETY_REVIEW',
          reason: `Serija ${batch.code} je odbačena: ${reason.trim()}`,
          version: { increment: 1 },
        },
      });
      for (const s of selections) {
        await tx.changeRequest.create({
          data: {
            userId: s.consumptionDay.userId,
            subscriptionId: s.consumptionDay.subscriptionId,
            consumptionDayId: s.consumptionDayId,
            category: 'SAFETY_REVIEW',
            payload: { cause: 'BATCH_REJECTED', batchCode: batch.code, mealSelectionId: s.id },
            message: `Serija ${batch.code} nije prošla proveru (${reason.trim()}). Obrok mora da se zameni ili nadoknadi.`,
          },
        });
      }
      await this.audit.record(
        {
          action: 'production.reject',
          entityType: 'ProductionBatch',
          entityId: id,
          actorUserId: actorId,
          reason,
          after: { affectedSelections: selections.length },
          request: req,
        },
        tx,
      );
    }, TX);
    return this.batch(id);
  }

  /**
   * Packing (spec §7.6): one labelled unit per meal portion, each in exactly one batch and one
   * customer box (manifest per subscription, delivery date and window). Labels carry the
   * approved allergen snapshot and the batch use-by instant.
   */
  async pack(id: string, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const batch = await this.lockBatch(tx, id);
      this.assertStatus(batch, ['APPROVED_FOR_PACKING']);
      const latest = await this.latestConsumptionEnd(tx, id);
      if (!batch.useByAt || (latest && batch.useByAt < latest.end)) {
        throw new AppException(
          'PRODUCTION_BLOCKED',
          HttpStatus.UNPROCESSABLE_ENTITY,
          'Rok upotrebe serije ne pokriva dan obroka; obroci se ne smeju obeležiti.',
        );
      }
      const snapshot = (
        batch.plan.demandSnapshot as unknown as { selections: TSnapshotSelection[] }
      ).selections;
      const allergenSnapshot = await tx.recipeAllergenSnapshot.findFirst({
        where: { recipeVersionId: batch.recipeVersionId },
        orderBy: { createdAt: 'desc' },
      });
      const allergens = allergenSnapshot
        ? [
            ...new Set([
              ...allergenSnapshot.contains,
              ...allergenSnapshot.mayContain,
              ...allergenSnapshot.crossContact,
            ]),
          ].sort()
        : [];
      // Only meals that are still safe and selected; reviewed meals never get a label.
      const selections = await tx.mealSelection.findMany({
        where: { productionBatchId: id, status: 'SELECTED' },
      });
      let units = 0;
      for (const s of selections) {
        const snap = snapshot.find((x) => x.selectionId === s.id);
        if (!snap) continue;
        const manifest = await tx.packingManifest.upsert({
          where: {
            subscriptionId_deliveryDate_windowTemplateId: {
              subscriptionId: snap.subscriptionId,
              deliveryDate: toDbDate(snap.deliveryDate),
              windowTemplateId: snap.windowTemplateId,
            },
          },
          create: {
            kitchenId: batch.kitchenId,
            subscriptionId: snap.subscriptionId,
            userId: snap.userId,
            deliveryDate: toDbDate(snap.deliveryDate),
            windowTemplateId: snap.windowTemplateId,
          },
          update: { status: 'OPEN', verifiedAt: null, verifiedById: null },
        });
        for (let unitIndex = 1; unitIndex <= s.quantity; unitIndex += 1) {
          await tx.packageUnit.create({
            data: {
              code: newUnitCode(() => randomInt(32) / 32),
              productionBatchId: id,
              recipeVersionId: batch.recipeVersionId,
              mealSelectionId: s.id,
              unitIndex,
              consumptionDayId: s.consumptionDayId,
              userId: snap.userId,
              manifestId: manifest.id,
              useByAt: batch.useByAt,
              allergens,
            },
          });
          units += 1;
        }
      }
      if (units === 0) {
        throw new AppException(
          'PRODUCTION_BLOCKED',
          HttpStatus.UNPROCESSABLE_ENTITY,
          'Nema obroka za pakovanje.',
        );
      }
      await tx.productionBatch.update({
        where: { id },
        data: { status: 'PACKED', version: { increment: 1 } },
      });
      await this.audit.record(
        {
          action: 'production.pack',
          entityType: 'ProductionBatch',
          entityId: id,
          actorUserId: actorId,
          after: { units },
          request: req,
        },
        tx,
      );
    }, TX);
    return this.batch(id);
  }

  /** Estimated vs actual material cost of a plan (cost snapshot for reporting). */
  static costSummary(batches: readonly BatchDto[]) {
    const sum = (pick: (b: BatchDto) => string | null) =>
      roundMoney(batches.reduce((acc, b) => acc.plus(dec(pick(b) ?? 0)), ZERO)).toFixed(2);
    return {
      estimated: sum((b) => b.estimatedMaterialCost),
      actual: sum((b) => b.actualMaterialCost),
    };
  }
}
