import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import {
  fromDbDate,
  isLocalDate,
  toDbDate,
  type TLocalDate,
} from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { dec, roundMoney, type TDec, ZERO } from '../catalog/calc/decimal.js';
import { toCanonical, type TMeasureUnit } from '../catalog/calc/units.js';
import { allocateFefo } from './calc/stock.js';
import type {
  AdjustmentDto,
  CreateStorageLocationDto,
  OpeningLotDto,
  StockItemDto,
  StockMovementDto,
  StorageLocationDto,
} from './dto/kitchen.dto.js';
import { needKey, type TNeed } from './needs.js';

type TDb = Prisma.TransactionClient;
const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);

export type TLotBalance = { onHand: TDec; reserved: TDec; available: TDec };

/**
 * Stock ledger (spec §7.7, §12.3, ADR 011): lots, signed movements (on hand = Σ, guarded ≥ 0
 * by the database), reservations that lower availability, FEFO allocation and consumption
 * from exact lots. Mutations lock the affected lot rows.
 */
@Injectable()
export class StockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  lockLots = async (tx: TDb, lotIds: readonly string[]) => {
    if (lotIds.length === 0) return;
    await tx.$queryRaw`SELECT "id" FROM "stock_lot" WHERE "id" = ANY(${[...lotIds]}::uuid[]) FOR UPDATE`;
  };

  /** On hand, actively reserved and available per lot. */
  async balances(db: TDb, lotIds: readonly string[]): Promise<Map<string, TLotBalance>> {
    const ids = [...lotIds];
    const [moves, reserved] = [
      await db.stockMovement.groupBy({
        by: ['lotId'],
        where: { lotId: { in: ids } },
        _sum: { quantity: true },
      }),
      await db.stockReservation.groupBy({
        by: ['lotId'],
        where: { lotId: { in: ids }, status: 'ACTIVE' },
        _sum: { quantity: true },
      }),
    ];
    const result = new Map<string, TLotBalance>();
    for (const id of ids) {
      const onHand = dec(moves.find((m) => m.lotId === id)?._sum.quantity ?? 0);
      const res = dec(reserved.find((r) => r.lotId === id)?._sum.quantity ?? 0);
      result.set(id, { onHand, reserved: res, available: onHand.minus(res) });
    }
    return result;
  }

  /** Usable lots of one item (available, not quarantined), oldest expiry first. */
  async usableLots(
    db: TDb,
    kitchenId: string,
    item: Pick<TNeed, 'ingredientId' | 'packagingSkuId'>,
  ) {
    const lots = await db.stockLot.findMany({
      where: {
        kitchenId,
        status: 'AVAILABLE',
        ...(item.ingredientId
          ? { ingredientId: item.ingredientId }
          : { packagingSkuId: item.packagingSkuId }),
      },
      orderBy: [{ expiryDate: 'asc' }, { receivedAt: 'asc' }],
    });
    const balances = await this.balances(
      db,
      lots.map((l) => l.id),
    );
    return lots.map((l) => ({
      lotId: l.id,
      available: balances.get(l.id)!.available,
      expiryDate: l.expiryDate ? fromDbDate(l.expiryDate) : null,
      receivedAt: l.receivedAt,
      unitCost: dec(l.unitCost),
    }));
  }

  /** Reserves `quantity` FEFO for a batch; returns what could not be reserved. */
  async reserve(
    tx: TDb,
    kitchenId: string,
    item: TNeed,
    quantity: TDec,
    productionBatchId: string,
    useDate: TLocalDate,
  ): Promise<TDec> {
    if (quantity.lte(0)) return ZERO;
    const candidates = await tx.stockLot.findMany({
      where: {
        kitchenId,
        status: 'AVAILABLE',
        ...(item.ingredientId
          ? { ingredientId: item.ingredientId }
          : { packagingSkuId: item.packagingSkuId }),
      },
      select: { id: true },
    });
    await this.lockLots(
      tx,
      candidates.map((c) => c.id),
    );
    const lots = await this.usableLots(tx, kitchenId, item);
    const { allocations, shortage } = allocateFefo(lots, quantity, useDate);
    for (const a of allocations) {
      await tx.stockReservation.create({
        data: { lotId: a.lotId, productionBatchId, quantity: a.quantity.toFixed(4) },
      });
    }
    return shortage;
  }

  /** Consumes every active reservation of a batch from its exact lots; returns the cost. */
  async consumeReservations(
    tx: TDb,
    kitchenId: string,
    productionBatchId: string,
    actorId: string,
  ) {
    const reservations = await tx.stockReservation.findMany({
      where: { productionBatchId, status: 'ACTIVE' },
      include: { lot: true },
    });
    await this.lockLots(
      tx,
      reservations.map((r) => r.lotId),
    );
    let cost = ZERO;
    for (const r of reservations) {
      await tx.stockMovement.create({
        data: {
          kitchenId,
          lotId: r.lotId,
          type: 'CONSUME',
          quantity: dec(r.quantity).neg().toFixed(4),
          productionBatchId,
          reason: 'Izdavanje za proizvodnju',
          actorUserId: actorId,
        },
      });
      await tx.stockReservation.update({ where: { id: r.id }, data: { status: 'CONSUMED' } });
      cost = cost.plus(dec(r.quantity).times(dec(r.lot.unitCost)));
    }
    return roundMoney(cost);
  }

  async releaseReservations(tx: TDb, productionBatchId: string) {
    await tx.stockReservation.updateMany({
      where: { productionBatchId, status: 'ACTIVE' },
      data: { status: 'RELEASED' },
    });
  }

  // ── Views ───────────────────────────────────────────────────────────────────

  async stock(kitchenId: string): Promise<StockItemDto[]> {
    const lots = await this.prisma.stockLot.findMany({
      where: { kitchenId, status: { not: 'DISCARDED' } },
      include: { ingredient: true, packagingSku: true, supplier: true, storageLocation: true },
      orderBy: [{ expiryDate: 'asc' }, { receivedAt: 'asc' }],
    });
    const balances = await this.balances(
      this.prisma,
      lots.map((l) => l.id),
    );
    const items = new Map<string, StockItemDto>();
    for (const lot of lots) {
      const b = balances.get(lot.id)!;
      if (b.onHand.lte(0) && b.reserved.lte(0)) continue;
      const key = needKey(lot);
      const item =
        items.get(key) ??
        ({
          ingredientId: lot.ingredientId,
          packagingSkuId: lot.packagingSkuId,
          name: lot.ingredient?.name ?? lot.packagingSku?.name ?? '?',
          canonicalUnit: lot.ingredient?.canonicalUnit ?? 'PIECE',
          onHand: '0',
          reserved: '0',
          available: '0',
          lots: [],
        } satisfies StockItemDto);
      item.onHand = dec(item.onHand).plus(b.onHand).toFixed(4);
      item.reserved = dec(item.reserved).plus(b.reserved).toFixed(4);
      item.available = dec(item.available).plus(b.available).toFixed(4);
      item.lots.push({
        id: lot.id,
        lotCode: lot.lotCode,
        supplierName: lot.supplier?.name ?? null,
        receivedAt: lot.receivedAt.toISOString(),
        expiryDate: lot.expiryDate ? fromDbDate(lot.expiryDate) : null,
        onHand: b.onHand.toFixed(4),
        reserved: b.reserved.toFixed(4),
        unitCost: dec(lot.unitCost).toFixed(6),
        status: lot.status,
        location: lot.storageLocation?.name ?? null,
      });
      items.set(key, item);
    }
    return [...items.values()].sort((a, b) => a.name.localeCompare(b.name, 'sr'));
  }

  async movements(kitchenId: string, lotId?: string): Promise<StockMovementDto[]> {
    const rows = await this.prisma.stockMovement.findMany({
      where: { kitchenId, ...(lotId ? { lotId } : {}) },
      include: {
        lot: { include: { ingredient: true, packagingSku: true } },
        productionBatch: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return rows.map((m) => ({
      id: m.id,
      type: m.type,
      quantity: dec(m.quantity).toFixed(4),
      itemName: m.lot.ingredient?.name ?? m.lot.packagingSku?.name ?? '?',
      canonicalUnit: m.lot.ingredient?.canonicalUnit ?? 'PIECE',
      lotCode: m.lot.lotCode,
      batchCode: m.productionBatch?.code ?? null,
      reason: m.reason,
      createdAt: m.createdAt.toISOString(),
    }));
  }

  async locations(kitchenId: string): Promise<StorageLocationDto[]> {
    const rows = await this.prisma.storageLocation.findMany({
      where: { kitchenId },
      orderBy: { code: 'asc' },
    });
    return rows.map((l) => ({
      id: l.id,
      code: l.code,
      name: l.name,
      minTempC: l.minTempC?.toString() ?? null,
      maxTempC: l.maxTempC?.toString() ?? null,
      isActive: l.isActive,
    }));
  }

  // ── Mutations ───────────────────────────────────────────────────────────────

  async createLocation(
    kitchenId: string,
    dto: CreateStorageLocationDto,
    actorId: string,
    req: Request,
  ) {
    if (!(await this.prisma.kitchen.findUnique({ where: { id: kitchenId } }))) throw notFound();
    if (
      await this.prisma.storageLocation.findUnique({
        where: { kitchenId_code: { kitchenId, code: dto.code } },
      })
    ) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Lokacija sa ovom oznakom već postoji.',
      );
    }
    const row = await this.prisma.storageLocation.create({
      data: {
        kitchenId,
        code: dto.code,
        name: dto.name.trim(),
        minTempC: dto.minTempC ?? null,
        maxTempC: dto.maxTempC ?? null,
      },
    });
    await this.audit.record({
      action: 'storage_location.create',
      entityType: 'StorageLocation',
      entityId: row.id,
      actorUserId: actorId,
      after: dto,
      request: req,
    });
    return this.locations(kitchenId);
  }

  /** Waste or correction with a reason; never below what is reserved for production. */
  async adjust(dto: AdjustmentDto, actorId: string, req: Request) {
    const lot = await this.prisma.stockLot.findUnique({ where: { id: dto.lotId } });
    if (!lot) throw notFound();
    const amount = dec(dto.quantity);
    if (amount.isZero() || (dto.type === 'WASTE' && amount.lte(0))) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        quantity: ['Unesite količinu različitu od nule (otpad je pozitivan broj).'],
      });
    }
    const signed = dto.type === 'WASTE' ? amount.neg() : amount;
    await this.prisma.$transaction(async (tx) => {
      await this.lockLots(tx, [lot.id]);
      const balance = (await this.balances(tx, [lot.id])).get(lot.id)!;
      if (balance.onHand.plus(signed).lt(balance.reserved)) {
        throw new AppException(
          'STOCK_SHORTAGE',
          HttpStatus.CONFLICT,
          'Posle izmene stanje bi bilo manje od rezervisanog za proizvodnju.',
        );
      }
      await tx.stockMovement.create({
        data: {
          kitchenId: lot.kitchenId,
          lotId: lot.id,
          type: dto.type,
          quantity: signed.toFixed(4),
          reason: dto.reason.trim(),
          actorUserId: actorId,
        },
      });
      await this.audit.record(
        {
          action: `stock.${dto.type.toLowerCase()}`,
          entityType: 'StockLot',
          entityId: lot.id,
          actorUserId: actorId,
          after: { quantity: signed.toFixed(4) },
          reason: dto.reason,
          request: req,
        },
        tx,
      );
    });
    return this.stock(lot.kitchenId);
  }

  /** Receipt without a purchase order (opening balance, spot purchase), with full lot data. */
  async receiveLot(kitchenId: string, dto: OpeningLotDto, actorId: string, req: Request) {
    if ((dto.ingredientId ? 1 : 0) + (dto.packagingSkuId ? 1 : 0) !== 1) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        ingredientId: ['Izaberite namirnicu ili ambalažu.'],
      });
    }
    if (dto.expiryDate && !isLocalDate(dto.expiryDate)) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        expiryDate: ['Neispravan datum.'],
      });
    }
    const ingredient = dto.ingredientId
      ? await this.prisma.ingredient.findUnique({ where: { id: dto.ingredientId } })
      : null;
    if (dto.ingredientId && !ingredient) throw notFound();
    if (
      dto.packagingSkuId &&
      !(await this.prisma.packagingSku.findUnique({ where: { id: dto.packagingSkuId } }))
    )
      throw notFound();
    const quantity = ingredient
      ? toCanonical(dec(dto.quantity), dto.unit as TMeasureUnit, {
          canonicalUnit: ingredient.canonicalUnit,
          densityGPerMl: ingredient.densityGPerMl ? dec(ingredient.densityGPerMl) : null,
          pieceWeightG: ingredient.pieceWeightG ? dec(ingredient.pieceWeightG) : null,
        })
      : dec(dto.quantity);
    await this.prisma.$transaction(async (tx) => {
      const lot = await tx.stockLot.create({
        data: {
          kitchenId,
          ingredientId: dto.ingredientId ?? null,
          packagingSkuId: dto.packagingSkuId ?? null,
          supplierId: dto.supplierId ?? null,
          lotCode: dto.lotCode.trim(),
          receivedAt: new Date(),
          expiryDate: dto.expiryDate ? toDbDate(dto.expiryDate) : null,
          receivedQuantity: quantity.toFixed(4),
          unitCost: dec(dto.totalNetCost).div(quantity).toFixed(6),
          storageLocationId: dto.storageLocationId ?? null,
        },
      });
      await tx.stockMovement.create({
        data: {
          kitchenId,
          lotId: lot.id,
          type: 'RECEIPT',
          quantity: quantity.toFixed(4),
          reason: dto.reason.trim(),
          actorUserId: actorId,
        },
      });
      await this.audit.record(
        {
          action: 'stock.receive_without_order',
          entityType: 'StockLot',
          entityId: lot.id,
          actorUserId: actorId,
          after: { ...dto, canonicalQuantity: quantity.toFixed(4) },
          reason: dto.reason,
          request: req,
        },
        tx,
      );
    });
    return this.stock(kitchenId);
  }
}
