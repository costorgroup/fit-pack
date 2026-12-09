import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception.js';
import { fromDbDate } from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { dec, ZERO } from '../catalog/calc/decimal.js';
import type {
  LotSearchResultDto,
  LotTraceDto,
  TraceBatchDto,
  UnitTraceDto,
} from './dto/kitchen.dto.js';

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);

/**
 * Traceability (spec §12.5): forward from a supplier lot to batches, labelled units and the
 * customers who received them; backward from a unit code to the exact lots and suppliers.
 * Customer contact details are only included for staff with `customers.read`.
 */
@Injectable()
export class TraceabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async search(kitchenId: string, query: string): Promise<LotSearchResultDto[]> {
    const q = query.trim();
    if (q.length < 2) return [];
    const lots = await this.prisma.stockLot.findMany({
      where: {
        kitchenId,
        OR: [
          { lotCode: { contains: q, mode: 'insensitive' } },
          { ingredient: { name: { contains: q, mode: 'insensitive' } } },
          { packagingSku: { name: { contains: q, mode: 'insensitive' } } },
        ],
      },
      include: { ingredient: true, packagingSku: true, supplier: true },
      orderBy: { receivedAt: 'desc' },
      take: 30,
    });
    return lots.map((l) => ({
      lotId: l.id,
      lotCode: l.lotCode,
      itemName: l.ingredient?.name ?? l.packagingSku?.name ?? '?',
      supplierName: l.supplier?.name ?? null,
      receivedAt: l.receivedAt.toISOString(),
    }));
  }

  async lot(lotId: string, withContacts: boolean): Promise<LotTraceDto> {
    const lot = await this.prisma.stockLot.findUnique({
      where: { id: lotId },
      include: {
        ingredient: true,
        packagingSku: true,
        supplier: true,
        movements: { where: { type: 'CONSUME', productionBatchId: { not: null } } },
      },
    });
    if (!lot) throw notFound();
    const byBatch = new Map<string, typeof lot.movements>();
    for (const m of lot.movements)
      byBatch.set(m.productionBatchId!, [...(byBatch.get(m.productionBatchId!) ?? []), m]);
    const batches = await this.prisma.productionBatch.findMany({
      where: { id: { in: [...byBatch.keys()] } },
      include: { plan: true, recipeVersion: { include: { recipe: true } }, units: true },
      orderBy: { code: 'asc' },
    });
    const units = batches.flatMap((b) => b.units);
    const selections = await this.prisma.mealSelection.findMany({
      where: { id: { in: units.map((u) => u.mealSelectionId) } },
      include: {
        consumptionDay: {
          include: {
            subscription: {
              include: { order: true, user: { include: { customerProfile: true } } },
            },
          },
        },
      },
    });
    const manifests = await this.prisma.packingManifest.findMany({
      where: { id: { in: [...new Set(units.map((u) => u.manifestId))] } },
    });
    const out: TraceBatchDto[] = batches.map((b) => ({
      code: b.code,
      recipeName: b.recipeVersion.recipe.name,
      productionDate: fromDbDate(b.plan.productionDate),
      status: b.status,
      consumedQuantity: (byBatch.get(b.id) ?? [])
        .reduce((acc, m) => acc.plus(dec(m.quantity).neg()), ZERO)
        .toFixed(4),
      customers: b.units.map((u) => {
        const s = selections.find((x) => x.id === u.mealSelectionId)!;
        const sub = s.consumptionDay.subscription;
        return {
          customer: sub.user.customerProfile?.displayName ?? sub.order.number,
          email: withContacts ? sub.user.email : null,
          orderNumber: sub.order.number,
          consumptionDate: fromDbDate(s.consumptionDay.localDate),
          deliveryDate: fromDbDate(manifests.find((m) => m.id === u.manifestId)!.deliveryDate),
          unitCode: u.code,
        };
      }),
    }));
    return {
      lotId: lot.id,
      lotCode: lot.lotCode,
      itemName: lot.ingredient?.name ?? lot.packagingSku?.name ?? '?',
      canonicalUnit: lot.ingredient?.canonicalUnit ?? 'PIECE',
      supplierName: lot.supplier?.name ?? null,
      receivedAt: lot.receivedAt.toISOString(),
      expiryDate: lot.expiryDate ? fromDbDate(lot.expiryDate) : null,
      status: lot.status,
      batches: out,
    };
  }

  async unit(code: string): Promise<UnitTraceDto> {
    const unit = await this.prisma.packageUnit.findUnique({
      where: { code: code.trim().toUpperCase() },
      include: {
        productionBatch: {
          include: {
            plan: true,
            recipeVersion: { include: { recipe: true } },
            movements: {
              where: { type: 'CONSUME' },
              include: {
                lot: { include: { ingredient: true, packagingSku: true, supplier: true } },
              },
            },
          },
        },
      },
    });
    if (!unit) throw notFound();
    const day = await this.prisma.consumptionDay.findUniqueOrThrow({
      where: { id: unit.consumptionDayId },
    });
    const b = unit.productionBatch;
    const lots = new Map<string, UnitTraceDto['lots'][number]>();
    for (const m of b.movements) {
      const current = lots.get(m.lotId);
      const qty = dec(m.quantity)
        .neg()
        .plus(current ? dec(current.quantity) : ZERO);
      lots.set(m.lotId, {
        lotId: m.lotId,
        lotCode: m.lot.lotCode,
        itemName: m.lot.ingredient?.name ?? m.lot.packagingSku?.name ?? '?',
        canonicalUnit: m.lot.ingredient?.canonicalUnit ?? 'PIECE',
        supplierName: m.lot.supplier?.name ?? null,
        expiryDate: m.lot.expiryDate ? fromDbDate(m.lot.expiryDate) : null,
        quantity: qty.toFixed(4),
      });
    }
    return {
      code: unit.code,
      status: unit.status,
      mealName: b.recipeVersion.recipe.name,
      batchCode: b.code,
      productionDate: fromDbDate(b.plan.productionDate),
      consumptionDate: fromDbDate(day.localDate),
      lots: [...lots.values()].sort((a, c) => a.itemName.localeCompare(c.itemName, 'sr')),
    };
  }

  /**
   * Quarantine (e.g. supplier recall): the lot can no longer be reserved or issued and its
   * open reservations are released, so affected batches show missing coverage.
   */
  async quarantine(
    lotId: string,
    reason: string,
    actorId: string,
    req: Request,
    withContacts: boolean,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "stock_lot" WHERE "id" = ${lotId}::uuid FOR UPDATE`;
      const lot = await tx.stockLot.findUnique({ where: { id: lotId } });
      if (!lot) throw notFound();
      await tx.stockLot.update({ where: { id: lotId }, data: { status: 'QUARANTINED' } });
      const released = await tx.stockReservation.updateMany({
        where: { lotId, status: 'ACTIVE' },
        data: { status: 'RELEASED' },
      });
      await this.audit.record(
        {
          action: 'stock.quarantine',
          entityType: 'StockLot',
          entityId: lotId,
          actorUserId: actorId,
          before: { status: lot.status },
          after: { status: 'QUARANTINED', releasedReservations: released.count },
          reason,
          request: req,
        },
        tx,
      );
    });
    return this.lot(lotId, withContacts);
  }
}
