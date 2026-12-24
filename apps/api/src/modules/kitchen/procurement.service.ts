import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import {
  addDays,
  daysBetween,
  fromDbDate,
  isLocalDate,
  localDateOf,
  toDbDate,
  type TLocalDate,
} from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { chooseOffer } from '../catalog/calc/cost.js';
import { dec, roundMoney, type TDec, ZERO } from '../catalog/calc/decimal.js';
import { toCanonical } from '../catalog/calc/units.js';
import { effectiveAt, ingredientInclude, toIngredientInfo } from '../catalog/loader.js';
import { procurementLine } from './calc/procurement.js';
import { coverByDate } from './calc/stock.js';
import { DemandService } from './demand.service.js';
import type {
  GenerateProcurementDto,
  ProcurementPlanDto,
  PurchaseOrderDto,
  ReceiveGoodsDto,
  SendPurchaseOrderDto,
  UpdateProcurementItemDto,
} from './dto/kitchen.dto.js';
import { issueLabel } from './calc/requirements.js';
import { needKey, portionNeeds, type TNeed } from './needs.js';
import { StockService } from './stock.service.js';
import { type TPortionTier } from '../catalog/calc/calorie-levels.js';

type TDb = Prisma.TransactionClient;
type TItem = Pick<TNeed, 'ingredientId' | 'packagingSkuId' | 'name' | 'canonicalUnit'>;
/** Demand of one item per day of use (dispatch date). */
type TDatedNeed = TItem & { byDate: Map<TLocalDate, TDec> };

const UNIT_SHORT: Record<string, string> = { G: 'g', KG: 'kg', ML: 'ml', L: 'l', PIECE: 'kom' };

const addDated = (
  target: Map<string, TDatedNeed>,
  need: TItem,
  date: TLocalDate,
  quantity: TDec,
) => {
  const key = needKey(need);
  const entry = target.get(key) ?? {
    ingredientId: need.ingredientId,
    packagingSkuId: need.packagingSkuId,
    name: need.name,
    canonicalUnit: need.canonicalUnit,
    byDate: new Map<TLocalDate, TDec>(),
  };
  entry.byDate.set(date, (entry.byDate.get(date) ?? ZERO).plus(quantity));
  target.set(key, entry);
};
const sumDated = (n: TDatedNeed | undefined) =>
  n ? [...n.byDate.values()].reduce((a, b) => a.plus(b), ZERO) : ZERO;

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const invalid = (field: string, message: string) =>
  new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
    [field]: [message],
  });
const TX = { timeout: 60_000, maxWait: 10_000 } as const;
const OPEN_PO = ['DRAFT', 'SENT', 'PARTIALLY_RECEIVED'] as const;

const planInclude = {
  items: { orderBy: { name: 'asc' } },
  purchaseOrders: { select: { id: true } },
} satisfies Prisma.ProcurementPlanInclude;

const poInclude = {
  supplier: true,
  lines: { orderBy: { description: 'asc' } },
  receipts: { include: { lines: true }, orderBy: { receivedAt: 'asc' } },
} satisfies Prisma.PurchaseOrderInclude;

/** A supplier offer normalized to the item's canonical unit. */
type TSupplyOffer = {
  supplierId: string;
  supplierName: string;
  supplierIngredientId: string | null;
  packQuantity: TDec;
  packUnitLabel: string;
  packPrice: TDec;
  vatRatePercent: TDec;
  minOrderPacks: number | null;
};

/**
 * Requisitions and purchasing (spec §12.2, §12.3, ADR 011). Demand = committed (locked batches
 * not covered by reservations) + optional forecast (selected meals without a plan, labelled
 * separately); shortage = demand + buffer − usable stock − incoming, rounded up to supplier
 * packs. Approval creates draft purchase orders; receipts create lots and RECEIPT movements.
 */
@Injectable()
export class ProcurementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly demand: DemandService,
    private readonly stock: StockService,
  ) {}

  // ── Inputs ──────────────────────────────────────────────────────────────────

  /** Requirements of locked, not yet started batches minus what is reserved for them. */
  private async committed(db: TDb, kitchenId: string, from: TLocalDate, to: TLocalDate) {
    const batches = await db.productionBatch.findMany({
      where: {
        kitchenId,
        status: 'PLANNED',
        plan: { productionDate: { gte: toDbDate(from), lte: toDbDate(to) } },
      },
      include: {
        plan: true,
        requirements: true,
        reservations: { where: { status: 'ACTIVE' }, include: { lot: true } },
      },
    });
    const out = new Map<string, TDatedNeed>();
    for (const b of batches) {
      for (const r of b.requirements) {
        const item = { ingredientId: r.ingredientId, packagingSkuId: r.packagingSkuId };
        const reserved = b.reservations
          .filter((x) => needKey(x.lot) === needKey(item))
          .reduce((acc, x) => acc.plus(dec(x.quantity)), ZERO);
        const gap = dec(r.requiredQuantity).minus(reserved);
        if (gap.lte(0)) continue;
        addDated(
          out,
          { ...item, name: r.name, canonicalUnit: r.canonicalUnit },
          fromDbDate(b.plan.productionDate),
          gap,
        );
      }
    }
    return out;
  }

  /** Selected meals on dispatch dates without a locked plan (forecast, may still change). */
  private async forecast(db: TDb, kitchenId: string, from: TLocalDate, to: TLocalDate) {
    const planned = new Set(
      (
        await db.productionPlan.findMany({
          where: { kitchenId, productionDate: { gte: toDbDate(from), lte: toDbDate(to) } },
          select: { productionDate: true },
        })
      ).map((p) => fromDbDate(p.productionDate)),
    );
    const lines = new Map<
      string,
      { date: TLocalDate; recipeVersionId: string; tier: TPortionTier; portions: number }
    >();
    let meals = 0;
    for (let date = from; date <= to; date = addDays(date, 1)) {
      if (planned.has(date)) continue;
      for (const s of await this.demand.dispatch(db, kitchenId, date)) {
        if (s.selectionStatus !== 'SELECTED' || !s.recipeVersionId || s.productionBatchId) continue;
        const key = `${date}|${s.recipeVersionId}|${s.portionTier}`;
        const line = lines.get(key) ?? {
          date,
          recipeVersionId: s.recipeVersionId,
          tier: s.portionTier,
          portions: 0,
        };
        line.portions += s.quantity;
        meals += s.quantity;
        lines.set(key, line);
      }
    }
    const out = new Map<string, TDatedNeed>();
    const issues = new Set<string>();
    for (const line of lines.values()) {
      const r = await portionNeeds(db, line.recipeVersionId, line.tier, line.portions);
      for (const issue of r.issues) issues.add(issueLabel(issue));
      for (const n of r.needs) addDated(out, n, line.date, n.quantity);
    }
    return { needs: out, meals, issues: [...issues] };
  }

  /** Unreserved stock that covers the dated demand (FEFO per day, never past a lot's expiry). */
  private async usable(db: TDb, kitchenId: string, need: TDatedNeed) {
    const lots = await this.stock.usableLots(db, kitchenId, need);
    return coverByDate(lots, need.byDate).covered;
  }

  /** Outstanding quantity on open purchase orders (drafts included: no double ordering). */
  private async incoming(db: TDb, kitchenId: string, item: TItem) {
    const lines = await db.purchaseOrderLine.findMany({
      where: {
        purchaseOrder: { kitchenId, status: { in: [...OPEN_PO] } },
        ...(item.ingredientId
          ? { ingredientId: item.ingredientId }
          : { packagingSkuId: item.packagingSkuId }),
      },
    });
    return lines.reduce(
      (acc, l) => acc.plus(dec(l.packQuantity).times(l.packs - l.receivedPacks)),
      ZERO,
    );
  }

  private async offer(db: TDb, item: TItem, asOf: Date): Promise<TSupplyOffer | null> {
    if (item.ingredientId) {
      const row = await db.ingredient.findUnique({
        where: { id: item.ingredientId },
        include: ingredientInclude(asOf),
      });
      if (!row) return null;
      const info = toIngredientInfo(row);
      const chosen = chooseOffer(info);
      if (!chosen) return null;
      const source = row.supplierItems.find((s) => s.id === chosen.offer.offerId)!;
      return {
        supplierId: chosen.offer.supplierId,
        supplierName: chosen.offer.supplierName,
        supplierIngredientId: source.id,
        packQuantity: toCanonical(chosen.offer.packQuantity, chosen.offer.packUnit, info),
        packUnitLabel: `${dec(source.packQuantity).toString().replace('.', ',')} ${UNIT_SHORT[source.packUnit] ?? source.packUnit}`,
        packPrice: chosen.offer.amount,
        vatRatePercent: dec(source.prices[0]!.vatRatePercent),
        minOrderPacks: source.minOrderPacks,
      };
    }
    const prices = await db.packagingPrice.findMany({
      where: {
        packagingSkuId: item.packagingSkuId!,
        supplierId: { not: null },
        ...effectiveAt(asOf),
      },
      include: { supplier: true },
      orderBy: { unitAmount: 'asc' },
    });
    const price = prices.find((p) => p.supplier?.status === 'ACTIVE');
    if (!price?.supplier) return null;
    return {
      supplierId: price.supplier.id,
      supplierName: price.supplier.name,
      supplierIngredientId: null,
      packQuantity: dec(1),
      packUnitLabel: '1 kom',
      packPrice: roundMoney(dec(price.unitAmount)),
      vatRatePercent: dec(price.vatRatePercent),
      minOrderPacks: null,
    };
  }

  // ── Plans ───────────────────────────────────────────────────────────────────

  async generate(
    dto: GenerateProcurementDto,
    actorId: string,
    req: Request,
  ): Promise<ProcurementPlanDto> {
    if (!isLocalDate(dto.fromDate)) throw invalid('fromDate', 'Neispravan datum.');
    if (!isLocalDate(dto.toDate)) throw invalid('toDate', 'Neispravan datum.');
    if (dto.toDate < dto.fromDate) throw invalid('toDate', 'Kraj perioda je pre početka.');
    if (daysBetween(dto.fromDate, dto.toDate) > 31)
      throw invalid('toDate', 'Period može imati najviše 31 dan.');
    if (!(await this.prisma.kitchen.findUnique({ where: { id: dto.kitchenId } }))) throw notFound();
    const now = new Date();
    const id = await this.prisma.$transaction(async (tx) => {
      const committed = await this.committed(tx, dto.kitchenId, dto.fromDate, dto.toDate);
      const fc = dto.includeForecast
        ? await this.forecast(tx, dto.kitchenId, dto.fromDate, dto.toDate)
        : { needs: new Map<string, TDatedNeed>(), meals: 0, issues: [] as string[] };
      const keys = [...new Set([...committed.keys(), ...fc.needs.keys()])];
      const notes: string[] = [];
      if (dto.includeForecast) {
        notes.push(
          `Prognoza: ${fc.meals} obroka koji još nisu u zaključanoj proizvodnji (mogu se promeniti).`,
        );
      }
      notes.push(...fc.issues.map((i) => `Količina nije izračunata: ${i}`));
      const items: Prisma.ProcurementPlanItemCreateWithoutPlanInput[] = [];
      let total = ZERO;
      for (const key of keys) {
        const base = (committed.get(key) ?? fc.needs.get(key))!;
        const committedQty = sumDated(committed.get(key));
        const forecastQty = sumDated(fc.needs.get(key));
        const dated: TDatedNeed = { ...base, byDate: new Map() };
        for (const n of [committed.get(key), fc.needs.get(key)]) {
          for (const [date, q] of n?.byDate ?? []) {
            dated.byDate.set(date, (dated.byDate.get(date) ?? ZERO).plus(q));
          }
        }
        // Spare stock may cover the safety buffer too: allocate demand × (1 + buffer) per day.
        const factor = dec(1).plus(dec(dto.bufferPercent).div(100));
        for (const [date, q] of dated.byDate) dated.byDate.set(date, q.times(factor));
        const usableStock = await this.usable(tx, dto.kitchenId, dated);
        const incoming = await this.incoming(tx, dto.kitchenId, base);
        const offer = await this.offer(tx, base, now);
        const line = procurementLine({
          demand: committedQty.plus(forecastQty),
          usableStock,
          incoming,
          bufferPercent: dec(dto.bufferPercent),
          packQuantity: offer?.packQuantity ?? null,
          minOrderPacks: offer?.minOrderPacks ?? null,
          packPrice: offer?.packPrice ?? null,
        });
        if (line.shortage.gt(0) && !offer)
          notes.push(`${base.name}: nema aktivne ponude dobavljača.`);
        if (line.cost) total = total.plus(line.cost);
        items.push({
          ingredientId: base.ingredientId,
          packagingSkuId: base.packagingSkuId,
          name: base.name,
          canonicalUnit: base.canonicalUnit,
          committedDemand: committedQty.toFixed(4),
          forecastDemand: forecastQty.toFixed(4),
          usableStock: usableStock.toFixed(4),
          incoming: incoming.toFixed(4),
          buffer: line.buffer.toFixed(4),
          shortage: line.shortage.toFixed(4),
          supplierId: offer?.supplierId ?? null,
          supplierIngredientId: offer?.supplierIngredientId ?? null,
          packQuantity: offer?.packQuantity.toFixed(4) ?? null,
          packUnitLabel: offer?.packUnitLabel ?? null,
          packPrice: offer?.packPrice.toFixed(2) ?? null,
          vatRatePercent: offer?.vatRatePercent.toFixed(2) ?? null,
          proposedPacks: line.packs,
          packs: line.packs,
          estimatedCost: line.cost?.toFixed(2) ?? null,
        });
      }
      const plan = await tx.procurementPlan.create({
        data: {
          kitchenId: dto.kitchenId,
          fromDate: toDbDate(dto.fromDate),
          toDate: toDbDate(dto.toDate),
          includeForecast: dto.includeForecast,
          bufferPercent: dto.bufferPercent.toFixed(2),
          estimatedTotal: roundMoney(total).toFixed(2),
          notes,
          createdById: actorId,
          items: { create: items },
        },
      });
      await this.audit.record(
        {
          action: 'procurement.generate',
          entityType: 'ProcurementPlan',
          entityId: plan.id,
          actorUserId: actorId,
          after: { ...dto, items: items.length },
          request: req,
        },
        tx,
      );
      return plan.id;
    }, TX);
    return this.plan(id);
  }

  private toPlan(
    p: Prisma.ProcurementPlanGetPayload<{ include: typeof planInclude }>,
    suppliers: Map<string, string>,
  ) {
    return {
      id: p.id,
      kitchenId: p.kitchenId,
      fromDate: fromDbDate(p.fromDate),
      toDate: fromDbDate(p.toDate),
      status: p.status,
      includeForecast: p.includeForecast,
      bufferPercent: dec(p.bufferPercent).toFixed(2),
      estimatedTotal: p.estimatedTotal?.toFixed(2) ?? null,
      computedAt: p.computedAt.toISOString(),
      notes: Array.isArray(p.notes) ? (p.notes as string[]) : [],
      purchaseOrderIds: p.purchaseOrders.map((o) => o.id),
      items: p.items.map((i) => ({
        id: i.id,
        name: i.name,
        canonicalUnit: i.canonicalUnit,
        committedDemand: dec(i.committedDemand).toFixed(4),
        forecastDemand: dec(i.forecastDemand).toFixed(4),
        usableStock: dec(i.usableStock).toFixed(4),
        incoming: dec(i.incoming).toFixed(4),
        buffer: dec(i.buffer).toFixed(4),
        shortage: dec(i.shortage).toFixed(4),
        supplierName: i.supplierId ? (suppliers.get(i.supplierId) ?? null) : null,
        packQuantity: i.packQuantity?.toFixed(4) ?? null,
        packUnitLabel: i.packUnitLabel,
        packPrice: i.packPrice?.toFixed(2) ?? null,
        proposedPacks: i.proposedPacks,
        packs: i.packs,
        estimatedCost: i.estimatedCost?.toFixed(2) ?? null,
        overrideReason: i.overrideReason,
      })),
    } satisfies ProcurementPlanDto;
  }

  private async supplierNames(ids: readonly (string | null)[]) {
    const rows = await this.prisma.supplier.findMany({
      where: { id: { in: [...new Set(ids.filter((x): x is string => !!x))] } },
      select: { id: true, name: true },
    });
    return new Map(rows.map((s) => [s.id, s.name]));
  }

  async plan(id: string): Promise<ProcurementPlanDto> {
    const p = await this.prisma.procurementPlan.findUnique({ where: { id }, include: planInclude });
    if (!p) throw notFound();
    return this.toPlan(p, await this.supplierNames(p.items.map((i) => i.supplierId)));
  }

  async plans(kitchenId: string): Promise<ProcurementPlanDto[]> {
    const rows = await this.prisma.procurementPlan.findMany({
      where: { kitchenId },
      include: planInclude,
      orderBy: { computedAt: 'desc' },
      take: 20,
    });
    const names = await this.supplierNames(rows.flatMap((p) => p.items.map((i) => i.supplierId)));
    return rows.map((p) => this.toPlan(p, names));
  }

  /** Manual pack change (spec §12.2: every override has a reason). */
  async updateItem(
    planId: string,
    itemId: string,
    dto: UpdateProcurementItemDto,
    actorId: string,
    req: Request,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const item = await tx.procurementPlanItem.findUnique({
        where: { id: itemId },
        include: { plan: true },
      });
      if (!item || item.planId !== planId) throw notFound();
      if (item.plan.status !== 'DRAFT') {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Odobreno trebovanje se više ne menja.',
        );
      }
      if (dto.packs > 0 && !item.supplierId) throw invalid('packs', 'Stavka nema dobavljača.');
      await tx.procurementPlanItem.update({
        where: { id: itemId },
        data: {
          packs: dto.packs,
          overrideReason: dto.packs === item.proposedPacks ? null : dto.reason.trim(),
          estimatedCost: item.packPrice
            ? roundMoney(dec(item.packPrice).times(dto.packs)).toFixed(2)
            : null,
        },
      });
      const items = await tx.procurementPlanItem.findMany({ where: { planId } });
      await tx.procurementPlan.update({
        where: { id: planId },
        data: {
          estimatedTotal: roundMoney(
            items.reduce((acc, i) => acc.plus(dec(i.estimatedCost ?? 0)), ZERO),
          ).toFixed(2),
        },
      });
      await this.audit.record(
        {
          action: 'procurement.override',
          entityType: 'ProcurementPlanItem',
          entityId: itemId,
          actorUserId: actorId,
          before: { packs: item.packs },
          after: { packs: dto.packs },
          reason: dto.reason,
          request: req,
        },
        tx,
      );
    });
    return this.plan(planId);
  }

  /** Approval creates one draft purchase order per supplier (price snapshot per line). */
  async approve(planId: string, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "procurement_plan" WHERE "id" = ${planId}::uuid FOR UPDATE`;
      const plan = await tx.procurementPlan.findUnique({
        where: { id: planId },
        include: { items: true },
      });
      if (!plan) throw notFound();
      if (plan.status !== 'DRAFT') {
        throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Trebovanje je već obrađeno.');
      }
      const ordered = plan.items.filter((i) => i.packs > 0);
      const bySupplier = new Map<string, typeof ordered>();
      for (const item of ordered) {
        if (!item.supplierId || !item.packQuantity || !item.packPrice) {
          throw invalid('items', `${item.name}: nema dobavljača ili cene.`);
        }
        bySupplier.set(item.supplierId, [...(bySupplier.get(item.supplierId) ?? []), item]);
      }
      for (const [supplierId, items] of bySupplier) {
        await tx.purchaseOrder.create({
          data: {
            supplierId,
            kitchenId: plan.kitchenId,
            procurementPlanId: plan.id,
            estimatedTotal: roundMoney(
              items.reduce((acc, i) => acc.plus(dec(i.packPrice!).times(i.packs)), ZERO),
            ).toFixed(2),
            createdById: actorId,
            lines: {
              create: items.map((i) => ({
                ingredientId: i.ingredientId,
                packagingSkuId: i.packagingSkuId,
                supplierIngredientId: i.supplierIngredientId,
                description: `${i.name}${i.packUnitLabel ? ` (${i.packUnitLabel})` : ''}`,
                packs: i.packs,
                packQuantity: i.packQuantity!,
                packPrice: i.packPrice!,
                vatRatePercent: i.vatRatePercent ?? '20.00',
              })),
            },
          },
        });
      }
      await tx.procurementPlan.update({
        where: { id: planId },
        data: { status: 'APPROVED', approvedById: actorId, approvedAt: new Date() },
      });
      await this.audit.record(
        {
          action: 'procurement.approve',
          entityType: 'ProcurementPlan',
          entityId: planId,
          actorUserId: actorId,
          after: { purchaseOrders: bySupplier.size },
          request: req,
        },
        tx,
      );
    });
    return this.plan(planId);
  }

  // ── Purchase orders ─────────────────────────────────────────────────────────

  private toPo(o: Prisma.PurchaseOrderGetPayload<{ include: typeof poInclude }>): PurchaseOrderDto {
    const linePrice = new Map(o.lines.map((l) => [l.id, dec(l.packPrice)]));
    return {
      id: o.id,
      number: o.number,
      supplierName: o.supplier.name,
      kitchenId: o.kitchenId,
      status: o.status,
      expectedDeliveryDate: o.expectedDeliveryDate ? fromDbDate(o.expectedDeliveryDate) : null,
      estimatedTotal: dec(o.estimatedTotal).toFixed(2),
      createdAt: o.createdAt.toISOString(),
      lines: o.lines.map((l) => ({
        id: l.id,
        description: l.description,
        packs: l.packs,
        packQuantity: dec(l.packQuantity).toFixed(4),
        canonicalUnit: l.packagingSkuId ? 'PIECE' : '',
        packPrice: dec(l.packPrice).toFixed(2),
        receivedPacks: l.receivedPacks,
      })),
      receipts: o.receipts.map((r) => ({
        id: r.id,
        receivedAt: r.receivedAt.toISOString(),
        documentRef: r.documentRef,
        lineCount: r.lines.length,
        priceVariance: roundMoney(
          r.lines.reduce(
            (acc, l) =>
              acc.plus(
                dec(l.actualPackPrice)
                  .minus(linePrice.get(l.purchaseOrderLineId) ?? ZERO)
                  .times(l.acceptedPacks),
              ),
            ZERO,
          ),
        ).toFixed(2),
      })),
    };
  }

  private async withUnits(dtos: PurchaseOrderDto[]) {
    const lines = await this.prisma.purchaseOrderLine.findMany({
      where: {
        id: { in: dtos.flatMap((d) => d.lines.map((l) => l.id)) },
        ingredientId: { not: null },
      },
      include: { purchaseOrder: false },
    });
    const ingredients = await this.prisma.ingredient.findMany({
      where: { id: { in: lines.map((l) => l.ingredientId!) } },
      select: { id: true, canonicalUnit: true },
    });
    for (const d of dtos) {
      for (const l of d.lines) {
        const row = lines.find((x) => x.id === l.id);
        if (row)
          l.canonicalUnit = ingredients.find((i) => i.id === row.ingredientId)?.canonicalUnit ?? '';
      }
    }
    return dtos;
  }

  async orders(kitchenId: string, status?: string): Promise<PurchaseOrderDto[]> {
    const rows = await this.prisma.purchaseOrder.findMany({
      where: {
        kitchenId,
        ...(status ? { status: status as Prisma.EnumPurchaseOrderStatusFilter['equals'] } : {}),
      },
      include: poInclude,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return this.withUnits(rows.map((o) => this.toPo(o)));
  }

  async order(id: string): Promise<PurchaseOrderDto> {
    const row = await this.prisma.purchaseOrder.findUnique({ where: { id }, include: poInclude });
    if (!row) throw notFound();
    return (await this.withUnits([this.toPo(row)]))[0]!;
  }

  /**
   * Marks a draft as sent. No supplier integration exists: staff send the order by their usual
   * channel (e-mail/phone) and confirm it here.
   */
  async send(id: string, dto: SendPurchaseOrderDto, actorId: string, req: Request) {
    if (dto.expectedDeliveryDate && !isLocalDate(dto.expectedDeliveryDate)) {
      throw invalid('expectedDeliveryDate', 'Neispravan datum.');
    }
    const updated = await this.prisma.purchaseOrder.updateMany({
      where: { id, status: 'DRAFT' },
      data: {
        status: 'SENT',
        sentAt: new Date(),
        expectedDeliveryDate: dto.expectedDeliveryDate ? toDbDate(dto.expectedDeliveryDate) : null,
      },
    });
    if (updated.count === 0) {
      if (!(await this.prisma.purchaseOrder.findUnique({ where: { id } }))) throw notFound();
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Poslati se može samo nacrt narudžbenice.',
      );
    }
    await this.audit.record({
      action: 'purchase_order.send',
      entityType: 'PurchaseOrder',
      entityId: id,
      actorUserId: actorId,
      after: dto,
      request: req,
    });
    return this.order(id);
  }

  async cancel(id: string, reason: string, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const po = await tx.purchaseOrder.findUnique({ where: { id }, include: { receipts: true } });
      if (!po) throw notFound();
      if (!['DRAFT', 'SENT'].includes(po.status) || po.receipts.length > 0) {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Narudžbenica sa prijemom ne može da se otkaže.',
        );
      }
      await tx.purchaseOrder.update({ where: { id }, data: { status: 'CANCELLED' } });
      await this.audit.record(
        {
          action: 'purchase_order.cancel',
          entityType: 'PurchaseOrder',
          entityId: id,
          actorUserId: actorId,
          reason,
          request: req,
        },
        tx,
      );
    });
    return this.order(id);
  }

  /**
   * Goods receipt: accepted packs become a lot (canonical quantity, actual unit cost, supplier
   * expiry) and a RECEIPT movement; rejected packs stay outstanding on the order.
   */
  async receive(id: string, dto: ReceiveGoodsDto, actorId: string, req: Request) {
    const today = localDateOf(new Date());
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "purchase_order" WHERE "id" = ${id}::uuid FOR UPDATE`;
      const po = await tx.purchaseOrder.findUnique({ where: { id }, include: { lines: true } });
      if (!po) throw notFound();
      if (!['SENT', 'PARTIALLY_RECEIVED'].includes(po.status)) {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Robu primate samo za poslatu narudžbenicu.',
        );
      }
      const seen = new Set<string>();
      for (const [i, l] of dto.lines.entries()) {
        const line = po.lines.find((x) => x.id === l.purchaseOrderLineId);
        if (!line || seen.has(line.id))
          throw invalid(`lines.${i}.purchaseOrderLineId`, 'Stavka ne pripada narudžbenici.');
        seen.add(line.id);
        if (l.acceptedPacks + l.rejectedPacks === 0)
          throw invalid(`lines.${i}.acceptedPacks`, 'Unesite količinu.');
        if (line.receivedPacks + l.acceptedPacks > line.packs) {
          throw invalid(
            `lines.${i}.acceptedPacks`,
            'Primljeno više pakovanja nego što je naručeno.',
          );
        }
        if (l.expiryDate && (!isLocalDate(l.expiryDate) || l.expiryDate < today)) {
          throw invalid(`lines.${i}.expiryDate`, 'Roba sa isteklim rokom se ne prima.');
        }
      }
      const receipt = await tx.goodsReceipt.create({
        data: {
          purchaseOrderId: id,
          kitchenId: po.kitchenId,
          receivedById: actorId,
          documentRef: dto.documentRef?.trim() || null,
          notes: dto.notes?.trim() || null,
        },
      });
      for (const l of dto.lines) {
        const line = po.lines.find((x) => x.id === l.purchaseOrderLineId)!;
        const receiptLine = await tx.goodsReceiptLine.create({
          data: {
            receiptId: receipt.id,
            purchaseOrderLineId: line.id,
            acceptedPacks: l.acceptedPacks,
            rejectedPacks: l.rejectedPacks,
            lotCode: l.lotCode.trim(),
            expiryDate: l.expiryDate ? toDbDate(l.expiryDate) : null,
            actualPackPrice: l.actualPackPrice,
            temperatureC: l.temperatureC ?? null,
            qualityNote: l.qualityNote?.trim() || null,
          },
        });
        if (l.acceptedPacks === 0) continue;
        const quantity = dec(line.packQuantity).times(l.acceptedPacks);
        const lot = await tx.stockLot.create({
          data: {
            kitchenId: po.kitchenId,
            ingredientId: line.ingredientId,
            packagingSkuId: line.packagingSkuId,
            supplierId: po.supplierId,
            lotCode: l.lotCode.trim(),
            receivedAt: new Date(),
            expiryDate: l.expiryDate ? toDbDate(l.expiryDate) : null,
            receivedQuantity: quantity.toFixed(4),
            unitCost: dec(l.actualPackPrice).div(dec(line.packQuantity)).toFixed(6),
            storageLocationId: l.storageLocationId ?? null,
            goodsReceiptLineId: receiptLine.id,
          },
        });
        await tx.stockMovement.create({
          data: {
            kitchenId: po.kitchenId,
            lotId: lot.id,
            type: 'RECEIPT',
            quantity: quantity.toFixed(4),
            reason: `Prijem ${po.number}`,
            actorUserId: actorId,
          },
        });
        await tx.purchaseOrderLine.update({
          where: { id: line.id },
          data: { receivedPacks: { increment: l.acceptedPacks } },
        });
      }
      const lines = await tx.purchaseOrderLine.findMany({ where: { purchaseOrderId: id } });
      const complete = lines.every((l) => l.receivedPacks >= l.packs);
      await tx.purchaseOrder.update({
        where: { id },
        data: { status: complete ? 'RECEIVED' : 'PARTIALLY_RECEIVED' },
      });
      await this.audit.record(
        {
          action: 'purchase_order.receive',
          entityType: 'PurchaseOrder',
          entityId: id,
          actorUserId: actorId,
          after: { receiptId: receipt.id, lines: dto.lines.length },
          request: req,
        },
        tx,
      );
    }, TX);
    return this.order(id);
  }
}
