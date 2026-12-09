import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { toDbDate, type TLocalDate } from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { dec, type TDec, ZERO } from '../catalog/calc/decimal.js';
import { DemandService } from '../kitchen/demand.service.js';
import type { ShipmentDto } from './dto/delivery.dto.js';
import { shipmentInclude, type TAddressSnapshot, toShipmentDto } from './view.js';

type TDb = Prisma.TransactionClient;
const TX = { timeout: 60_000, maxWait: 10_000 } as const;

/** Shipment states in which the box is still on its way (holds the order's cash due). */
export const OPEN_SHIPMENT = [
  'PLANNED',
  'READY_FOR_DISPATCH',
  'LOADED',
  'OUT_FOR_DELIVERY',
] as const;

/** Cash still owed on a cash-on-delivery order (total − collected), 0 for other orders. */
export const codOutstanding = async (db: TDb, orderId: string): Promise<TDec> => {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  if (order.paymentMethod !== 'COD' || order.paymentStatus !== 'COD_PENDING') return ZERO;
  const collected = await db.financialLedgerEntry.aggregate({
    where: { orderId, type: 'COD_COLLECTION' },
    _sum: { amount: true },
  });
  const left = dec(order.totalAmount).minus(dec(collected._sum.amount ?? 0));
  return left.gt(0) ? left : ZERO;
};

/**
 * Physical shipments (spec §7.8, §11.3, ADR 012): one box per subscription, delivery date and
 * two-hour window, built from the same drops as production and packing. A box is ready for
 * dispatch only when its packing manifest is verified.
 */
@Injectable()
export class DispatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly demand: DemandService,
  ) {}

  /** PLANNED boxes whose manifest is verified become READY_FOR_DISPATCH. */
  async refreshReadiness(tx: TDb, where: Prisma.DeliveryBatchWhereInput) {
    const planned = await tx.deliveryBatch.findMany({
      where: { ...where, status: 'PLANNED' },
      select: {
        id: true,
        subscriptionId: true,
        dispatchDate: true,
        windowTemplateId: true,
        manifestId: true,
      },
    });
    for (const s of planned) {
      const manifest = s.manifestId
        ? await tx.packingManifest.findUnique({ where: { id: s.manifestId } })
        : await tx.packingManifest.findUnique({
            where: {
              subscriptionId_deliveryDate_windowTemplateId: {
                subscriptionId: s.subscriptionId,
                deliveryDate: s.dispatchDate,
                windowTemplateId: s.windowTemplateId,
              },
            },
          });
      if (!manifest) continue;
      await tx.deliveryBatch.update({
        where: { id: s.id },
        data: {
          manifestId: manifest.id,
          ...(manifest.status === 'VERIFIED' ? { status: 'READY_FOR_DISPATCH' } : {}),
        },
      });
    }
  }

  /**
   * The order's outstanding cash travels with exactly one open box: the earliest one. Other
   * open boxes of the order carry nothing (no double collection).
   */
  async assignCod(tx: TDb, orderId: string) {
    const due = await codOutstanding(tx, orderId);
    const open = await tx.deliveryBatch.findMany({
      where: { orderId, status: { in: [...OPEN_SHIPMENT] } },
      orderBy: [{ dispatchDate: 'asc' }, { windowStartMinute: 'asc' }],
      include: { collection: true },
    });
    for (const [i, s] of open.entries()) {
      if (s.collection) continue;
      const amount = i === 0 ? due : ZERO;
      if (!dec(s.codAmount).eq(amount)) {
        await tx.deliveryBatch.update({
          where: { id: s.id },
          data: { codAmount: amount.toFixed(2) },
        });
      }
    }
  }

  /** Creates or updates the boxes of a dispatch date from current demand (idempotent). */
  async sync(tx: TDb, kitchenId: string, date: TLocalDate) {
    const demand = await this.demand.dispatch(tx, kitchenId, date);
    const groups = new Map<string, typeof demand>();
    for (const s of demand) {
      const key = `${s.subscriptionId}|${s.windowTemplateId}`;
      groups.set(key, [...(groups.get(key) ?? []), s]);
    }
    const keep = new Set<string>();
    const orders = new Set<string>();
    for (const rows of groups.values()) {
      const first = rows[0]!;
      const sub = await tx.subscription.findUniqueOrThrow({ where: { id: first.subscriptionId } });
      const window = await tx.deliveryWindowTemplate.findUniqueOrThrow({
        where: { id: first.windowTemplateId },
      });
      const address = await tx.customerAddress.findUniqueOrThrow({
        where: { id: sub.addressId },
        include: { city: true },
      });
      const snapshot: TAddressSnapshot = {
        street: address.street,
        houseNumber: address.houseNumber,
        entrance: address.entrance,
        floor: address.floor,
        apartment: address.apartment,
        intercom: address.intercom,
        deliveryNotes: address.deliveryNotes,
        city: address.city.name,
      };
      const dates = [...new Set(rows.map((r) => r.consumptionDate))].sort();
      const existing = await tx.deliveryBatch.findUnique({
        where: {
          subscriptionId_dispatchDate_windowTemplateId: {
            subscriptionId: sub.id,
            dispatchDate: toDbDate(date),
            windowTemplateId: window.id,
          },
        },
      });
      if (existing && !['PLANNED', 'READY_FOR_DISPATCH', 'CANCELLED'].includes(existing.status)) {
        keep.add(existing.id);
        continue; // on its way or done: never rewritten
      }
      const data = {
        windowStartMinute: window.startMinute,
        windowEndMinute: window.endMinute,
        deliveryMode: sub.deliveryMode,
        consumptionDates: dates.map(toDbDate),
        addressSnapshot: snapshot as unknown as Prisma.InputJsonValue,
        lat: address.lat,
        lng: address.lng,
      };
      const row = existing
        ? await tx.deliveryBatch.update({
            where: { id: existing.id },
            data: {
              ...data,
              ...(existing.status === 'CANCELLED' ? { status: 'PLANNED' as const } : {}),
            },
          })
        : await tx.deliveryBatch.create({
            data: {
              ...data,
              kitchenId,
              subscriptionId: sub.id,
              orderId: sub.orderId,
              userId: sub.userId,
              dispatchDate: toDbDate(date),
              windowTemplateId: window.id,
            },
          });
      keep.add(row.id);
      orders.add(sub.orderId);
    }
    // Boxes whose days were skipped or cancelled before dispatch are cancelled, not deleted.
    const stale = await tx.deliveryBatch.findMany({
      where: {
        kitchenId,
        dispatchDate: toDbDate(date),
        id: { notIn: [...keep] },
        status: { in: ['PLANNED', 'READY_FOR_DISPATCH'] },
        stopId: null,
      },
    });
    for (const s of stale) {
      await tx.deliveryBatch.update({
        where: { id: s.id },
        data: { status: 'CANCELLED', codAmount: '0' },
      });
      orders.add(s.orderId);
    }
    await this.refreshReadiness(tx, { kitchenId, dispatchDate: toDbDate(date) });
    for (const orderId of orders) await this.assignCod(tx, orderId);
    return { shipments: keep.size, cancelled: stale.length };
  }

  async syncAndList(kitchenId: string, date: TLocalDate, actorId: string, req: Request) {
    if (!(await this.prisma.kitchen.findUnique({ where: { id: kitchenId } }))) {
      throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    }
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`dispatch:${kitchenId}:${date}`}))`;
      return this.sync(tx, kitchenId, date);
    }, TX);
    await this.audit.record({
      action: 'delivery.plan_shipments',
      entityType: 'Kitchen',
      entityId: kitchenId,
      actorUserId: actorId,
      after: { date, ...result },
      request: req,
    });
    return this.list(kitchenId, date);
  }

  async list(kitchenId: string, date: TLocalDate): Promise<ShipmentDto[]> {
    await this.prisma.$transaction(
      (tx) => this.refreshReadiness(tx, { kitchenId, dispatchDate: toDbDate(date) }),
      TX,
    );
    const rows = await this.prisma.deliveryBatch.findMany({
      where: { kitchenId, dispatchDate: toDbDate(date) },
      include: shipmentInclude,
      orderBy: [{ windowStartMinute: 'asc' }, { createdAt: 'asc' }],
    });
    // Packed boxes count their labelled units; earlier, the selected portions of their days.
    const meals = await this.mealCounts(
      rows
        .filter((r) => !r.manifest)
        .map((r) => ({ id: r.id, subscriptionId: r.subscriptionId, dates: r.consumptionDates })),
    );
    return rows.map((r) =>
      toShipmentDto(
        r,
        r.manifest
          ? r.manifest.units.filter((u) => u.status !== 'DISCARDED').length
          : (meals.get(r.id) ?? 0),
      ),
    );
  }

  /** Meals (portions) per box: selected portions of its consumption dates. */
  async mealCounts(rows: readonly { id: string; subscriptionId: string; dates: Date[] }[]) {
    const out = new Map<string, number>();
    for (const r of rows) {
      const agg = await this.prisma.mealSelection.aggregate({
        where: { consumptionDay: { subscriptionId: r.subscriptionId, localDate: { in: r.dates } } },
        _sum: { quantity: true },
      });
      out.set(r.id, agg._sum.quantity ?? 0);
    }
    return out;
  }
}
