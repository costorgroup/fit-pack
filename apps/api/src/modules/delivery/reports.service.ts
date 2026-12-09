import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception.js';
import {
  addDays,
  daysBetween,
  isLocalDate,
  toDbDate,
  type TLocalDate,
} from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { dec } from '../catalog/calc/decimal.js';
import { ACTIVE_DAY_STATUSES } from '../subscriptions/schedule.service.js';
import { addressKey } from './calc/routing.js';
import type { OperationsDayDto, OperationsReportDto } from './dto/delivery.dto.js';
import type { TAddressSnapshot } from './view.js';

const invalid = (field: string, message: string) =>
  new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
    [field]: [message],
  });

/**
 * Daily operations report (spec §7.8, §11.5, §15.1): customer meals, production portions,
 * physical boxes, unique addresses, courier stops, routes and couriers are counted
 * separately — several subscriptions at one address are one stop but several boxes.
 */
@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async operations(kitchenId: string, from: string, to: string): Promise<OperationsReportDto> {
    if (!isLocalDate(from)) throw invalid('from', 'Neispravan datum.');
    if (!isLocalDate(to)) throw invalid('to', 'Neispravan datum.');
    if (to < from || daysBetween(from, to) > 31) throw invalid('to', 'Period od 1 do 32 dana.');
    if (!(await this.prisma.kitchen.findUnique({ where: { id: kitchenId } }))) {
      throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    }
    const days: OperationsDayDto[] = [];
    for (let d: TLocalDate = from; d <= to; d = addDays(d, 1))
      days.push(await this.day(kitchenId, d));
    return {
      kitchenId,
      from,
      to,
      activeSubscriptions: await this.prisma.subscription.count({
        where: { kitchenId, status: 'ACTIVE' },
      }),
      days,
    };
  }

  private async day(kitchenId: string, date: TLocalDate): Promise<OperationsDayDto> {
    const db = this.prisma;
    const at = toDbDate(date);
    const consumption = await db.consumptionDay.findMany({
      where: { kitchenId, localDate: at, status: { in: [...ACTIVE_DAY_STATUSES] } },
      select: { userId: true, selections: { select: { quantity: true } } },
    });
    const batches = await db.productionBatch.aggregate({
      where: { kitchenId, status: { not: 'REJECTED' }, plan: { productionDate: at } },
      _sum: { plannedPortions: true },
    });
    const shipments = await db.deliveryBatch.findMany({
      where: { kitchenId, dispatchDate: at, status: { not: 'CANCELLED' } },
      include: { collection: true },
    });
    const routes = await db.deliveryRoute.findMany({
      where: { kitchenId, dispatchDate: at, status: { not: 'CANCELLED' } },
      include: { _count: { select: { stops: true } } },
    });
    const reattempted = await db.deliveryException.count({
      where: { resolution: 'REATTEMPT', shipment: { kitchenId, dispatchDate: at } },
    });
    const modes = new Map<string, number>();
    for (const s of shipments) modes.set(s.deliveryMode, (modes.get(s.deliveryMode) ?? 0) + 1);
    const delivered = shipments.filter((s) => s.status === 'DELIVERED');
    const codExpected = shipments.reduce((acc, s) => acc.plus(dec(s.codAmount)), dec(0));
    const codCollected = shipments.reduce(
      (acc, s) => acc.plus(dec(s.collection?.amount ?? 0)),
      dec(0),
    );
    const outstanding = codExpected.minus(codCollected);
    return {
      date,
      consumingCustomers: new Set(consumption.map((c) => c.userId)).size,
      meals: consumption.reduce((n, c) => n + c.selections.reduce((m, s) => m + s.quantity, 0), 0),
      productionPortions: batches._sum.plannedPortions ?? 0,
      boxes: shipments.length,
      uniqueAddresses: new Set(
        shipments.map((s) => {
          const a = s.addressSnapshot as TAddressSnapshot;
          return addressKey({
            street: a.street,
            houseNumber: a.houseNumber,
            lat: Number(s.lat),
            lng: Number(s.lng),
          });
        }),
      ).size,
      stops: routes.reduce((n, r) => n + r._count.stops, 0),
      routes: routes.length,
      couriers: new Set(routes.map((r) => r.driverUserId).filter(Boolean)).size,
      modes: [...modes.entries()].map(([mode, count]) => ({ mode, shipments: count })),
      delivered: delivered.length,
      onTime: delivered.filter((s) => s.onTime === true).length,
      late: delivered.filter((s) => s.onTime === false).length,
      failed: shipments.filter((s) => s.status === 'FAILED').length,
      reattempted,
      plannedKm: routes
        .reduce((acc, r) => acc.plus(dec(r.plannedDistanceKm ?? 0)), dec(0))
        .toFixed(1),
      codExpected: codExpected.toFixed(2),
      codCollected: codCollected.toFixed(2),
      codOutstanding: (outstanding.gt(0) ? outstanding : dec(0)).toFixed(2),
    };
  }
}
