import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { Clock } from '../../common/time/clock.js';
import {
  fromDbDate,
  isLocalDate,
  localDateOf,
  toDbDate,
  type TLocalDate,
  zoneOffsetMinutes,
} from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { dec } from '../catalog/calc/decimal.js';
import { FiscalService } from '../fiscal/fiscal.service.js';
import { NotificationsService } from '../privacy/notifications.service.js';
import { ACTIVE_DAY_STATUSES } from '../subscriptions/schedule.service.js';
import { isOnTime } from './calc/routing.js';
import { codOutstanding, DispatchService } from './dispatch.service.js';
import type {
  CashShiftDto,
  CollectCodDto,
  DriverTodayDto,
  FailStopDto,
  RouteDto,
  SubmitCashShiftDto,
} from './dto/delivery.dto.js';
import { RoutesService } from './routes.service.js';
import { loadRoutes } from './view.js';

type TDb = Prisma.TransactionClient;
const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const blocked = (message: string) =>
  new AppException('DELIVERY_BLOCKED', HttpStatus.UNPROCESSABLE_ENTITY, message);
const wrongState = (message: string) => new AppException('CONFLICT', HttpStatus.CONFLICT, message);

/** Minutes after local midnight of the instant (business time zone). */
const localMinute = (instant: Date) => {
  const local = new Date(instant.getTime() + zoneOffsetMinutes(instant) * 60_000);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
};

/**
 * Driver workflow (spec §11.4, §13.3, §17.6, ADR 012). Every call is checked against the
 * route's assigned driver and the current state; food is handed over only after it was
 * scanned into the vehicle and while within use-by; cash is recorded to the exact amount due
 * and an order is never marked paid without it.
 */
@Injectable()
export class DriverService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly dispatch: DispatchService,
    private readonly clock: Clock,
    private readonly fiscal: FiscalService,
    private readonly notifications: NotificationsService,
    private readonly routes: RoutesService,
  ) {}

  private today = () => localDateOf(this.clock.now());

  async todayRoutes(driverId: string, date?: string): Promise<DriverTodayDto> {
    const day = date && isLocalDate(date) ? date : this.today();
    const routes = await loadRoutes(this.prisma, {
      driverUserId: driverId,
      dispatchDate: toDbDate(day),
      status: { not: 'CANCELLED' },
    });
    const stats = (await this.routes.stats([driverId])).get(driverId)!;
    return { date: day, routes, stats, home: await this.home(driverId) };
  }

  /** The driver's city kitchen (where boxes are picked up), else the city centre. */
  private async home(driverId: string) {
    const profile = await this.prisma.driverProfile.findUnique({
      where: { userId: driverId },
      include: { city: true },
    });
    if (!profile) return null;
    const kitchen = await this.prisma.kitchen.findFirst({
      where: { cityId: profile.cityId },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
    return kitchen
      ? { label: kitchen.name, lat: Number(kitchen.lat), lng: Number(kitchen.lng) }
      : {
          label: profile.city.name,
          lat: Number(profile.city.centerLat),
          lng: Number(profile.city.centerLng),
        };
  }

  /** Map line of the driver's own route (ADR 027). */
  path(driverId: string, routeId: string) {
    return this.routes.path(routeId, driverId);
  }

  /** Best order for the stops still to visit, from where the driver is (ADR 015). */
  async reoptimize(driverId: string, routeId: string, req: Request) {
    const r = await this.routes.reoptimize(routeId, driverId, req, driverId);
    return {
      ...r,
      changed: r.before.join() !== r.after.join(),
      route: await this.route(driverId, routeId),
    };
  }

  async route(driverId: string, routeId: string): Promise<RouteDto> {
    const [route] = await loadRoutes(this.prisma, { id: routeId });
    if (!route) throw notFound();
    if (route.driverUserId !== driverId) throw new AppException('FORBIDDEN', HttpStatus.FORBIDDEN);
    return route;
  }

  private async lockRoute(tx: TDb, driverId: string, routeId: string) {
    await tx.$queryRaw`SELECT "id" FROM "delivery_route" WHERE "id" = ${routeId}::uuid FOR UPDATE`;
    const route = await tx.deliveryRoute.findUnique({
      where: { id: routeId },
      include: { vehicle: true },
    });
    if (!route) throw notFound();
    if (route.driverUserId !== driverId) throw new AppException('FORBIDDEN', HttpStatus.FORBIDDEN);
    return route;
  }

  private async lockStop(tx: TDb, driverId: string, stopId: string) {
    const stop = await tx.deliveryStop.findUnique({ where: { id: stopId } });
    if (!stop) throw notFound();
    const route = await this.lockRoute(tx, driverId, stop.routeId);
    const fresh = await tx.deliveryStop.findUniqueOrThrow({
      where: { id: stopId },
      include: {
        shipments: { include: { manifest: { include: { units: true } }, collection: true } },
      },
    });
    return { route, stop: fresh };
  }

  // ── Loading ─────────────────────────────────────────────────────────────────

  /** Scans one labelled meal into the vehicle; a box is LOADED when all its units are in. */
  async pickup(driverId: string, routeId: string, code: string, _req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const route = await this.lockRoute(tx, driverId, routeId);
      if (route.status !== 'PLANNED') throw wrongState('Utovar je moguć samo pre polaska.');
      const unit = await tx.packageUnit.findUnique({ where: { code: code.trim().toUpperCase() } });
      if (!unit)
        throw new AppException(
          'WRONG_PACKAGE',
          HttpStatus.UNPROCESSABLE_ENTITY,
          'Nepoznat kod obroka.',
        );
      const shipment = await tx.deliveryBatch.findUnique({
        where: { manifestId: unit.manifestId },
        include: { stop: true },
      });
      if (!shipment || shipment.stop?.routeId !== routeId) {
        throw new AppException(
          'WRONG_PACKAGE',
          HttpStatus.UNPROCESSABLE_ENTITY,
          'Ovaj obrok nije na vašoj ruti.',
        );
      }
      await this.dispatch.refreshReadiness(tx, { id: shipment.id });
      const current = await tx.deliveryBatch.findUniqueOrThrow({ where: { id: shipment.id } });
      if (current.status === 'PLANNED') throw blocked('Kutija nije proverena na pakovanju.');
      if (!['READY_FOR_DISPATCH', 'LOADED'].includes(current.status))
        throw wrongState('Kutija nije za utovar.');
      if (unit.status !== 'VERIFIED') throw blocked('Obrok nije proveren u kutiji na pakovanju.');
      if (unit.useByAt && unit.useByAt <= this.clock.now())
        throw blocked('Obroku je istekao rok upotrebe.');
      const done = await tx.deliveryScan.findUnique({
        where: { packageUnitId_type_routeId: { packageUnitId: unit.id, type: 'PICKUP', routeId } },
      });
      if (!done) {
        await tx.deliveryScan.create({
          data: {
            shipmentId: shipment.id,
            packageUnitId: unit.id,
            type: 'PICKUP',
            routeId,
            actorUserId: driverId,
          },
        });
      }
      const units = await tx.packageUnit.count({
        where: { manifestId: unit.manifestId, status: 'VERIFIED' },
      });
      const scanned = await tx.deliveryScan.count({
        where: { shipmentId: shipment.id, type: 'PICKUP', routeId },
      });
      if (current.status === 'READY_FOR_DISPATCH' && scanned >= units) {
        await tx.deliveryBatch.update({
          where: { id: shipment.id },
          data: { status: 'LOADED', loadedAt: this.clock.now(), version: { increment: 1 } },
        });
      }
    });
    return this.route(driverId, routeId);
  }

  /** Departure: every box loaded (or failed as missing), cargo temperature within limit. */
  async start(driverId: string, routeId: string, temperatureC: string, req: Request) {
    await this.prisma
      .$transaction(async (tx) => {
        const route = await this.lockRoute(tx, driverId, routeId);
        if (route.status !== 'PLANNED') throw wrongState('Ruta je već krenula.');
        if (!route.vehicle) throw blocked('Ruti nije dodeljeno vozilo.');
        const dispatchDate = fromDbDate(route.dispatchDate);
        if (localDateOf(this.clock.now()) !== dispatchDate) {
          throw blocked(
            `Ruta se vozi na dan otpreme (${dispatchDate.slice(8)}.${dispatchDate.slice(5, 7)}.${dispatchDate.slice(0, 4)}.).`,
          );
        }
        const limit = route.vehicle.maxTempC ? dec(route.vehicle.maxTempC) : null;
        const value = dec(temperatureC);
        const ok = !!limit && value.lte(limit);
        await tx.deliveryTemperatureRecord.create({
          data: {
            routeId,
            stage: 'LOAD',
            valueC: value.toFixed(1),
            limitC: limit?.toFixed(1) ?? null,
            withinLimit: ok,
            recordedById: driverId,
          },
        });
        if (!ok) {
          // The reading is kept as evidence even though the start is refused.
          return {
            refused: `Temperatura u vozilu (${value.toFixed(1)} °C) je iznad dozvoljenih ${limit?.toFixed(1) ?? '—'} °C. Ne krećite; javite dispečeru.`,
          };
        }
        const shipments = await tx.deliveryBatch.findMany({ where: { stop: { routeId } } });
        const notLoaded = shipments.filter(
          (s) => !['LOADED', 'FAILED', 'CANCELLED'].includes(s.status),
        );
        if (notLoaded.length > 0) {
          throw blocked(
            `Nisu utovarene sve kutije (${notLoaded.length}). Skenirajte ih ili prijavite da nedostaju.`,
          );
        }
        const now = this.clock.now();
        await tx.deliveryBatch.updateMany({
          where: { id: { in: shipments.filter((s) => s.status === 'LOADED').map((s) => s.id) } },
          data: { status: 'OUT_FOR_DELIVERY' },
        });
        await tx.deliveryRoute.update({
          where: { id: routeId },
          data: { status: 'IN_PROGRESS', startedAt: now, version: { increment: 1 } },
        });
        await this.audit.record(
          {
            action: 'delivery.start_route',
            entityType: 'DeliveryRoute',
            entityId: routeId,
            actorUserId: driverId,
            after: { temperatureC },
            request: req,
          },
          tx,
        );
        return { refused: null };
      })
      .then((r) => {
        if (r.refused) throw blocked(r.refused);
      });
    // Live estimate and "on the way" e-mails after the commit; neither may block the driver.
    await this.routes.refreshLiveSafe(routeId);
    await this.notifications.deliveryOnTheWay(routeId).catch(() => 0);
    return this.route(driverId, routeId);
  }

  // ── Stops ───────────────────────────────────────────────────────────────────

  async arrive(driverId: string, stopId: string, req: Request) {
    const routeId = await this.prisma.$transaction(async (tx) => {
      const { route, stop } = await this.lockStop(tx, driverId, stopId);
      if (route.status !== 'IN_PROGRESS') throw wrongState('Ruta nije u toku.');
      if (stop.status === 'PENDING') {
        await tx.deliveryStop.update({
          where: { id: stopId },
          data: { status: 'ARRIVED', arrivedAt: this.clock.now() },
        });
      } else if (stop.status !== 'ARRIVED') {
        throw wrongState('Stajalište je završeno.');
      }
      return route.id;
    });
    void req;
    await this.routes.refreshLiveSafe(routeId);
    return this.route(driverId, routeId);
  }

  /** Records cash for one box: exactly the amount due; the order becomes COD_COLLECTED. */
  async collect(driverId: string, stopId: string, dto: CollectCodDto, req: Request) {
    const routeId = await this.prisma.$transaction(async (tx) => {
      const { route, stop } = await this.lockStop(tx, driverId, stopId);
      if (route.status !== 'IN_PROGRESS') throw wrongState('Ruta nije u toku.');
      if (!['PENDING', 'ARRIVED'].includes(stop.status))
        throw wrongState('Stajalište je završeno.');
      const shipment = stop.shipments.find((s) => s.id === dto.shipmentId);
      if (!shipment) throw notFound();
      if (shipment.collection) return route.id; // already recorded (retry)
      await tx.$queryRaw`SELECT "id" FROM "order" WHERE "id" = ${shipment.orderId}::uuid FOR UPDATE`;
      const due = await codOutstanding(tx, shipment.orderId);
      if (due.lte(0) || dec(shipment.codAmount).lte(0))
        throw wrongState('Za ovu kutiju nema naplate.');
      if (!dec(dto.amount).eq(due)) {
        throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
          amount: [
            `Naplaćuje se tačno ${due.toFixed(2)} RSD (kusur vraćate kupcu). Ako kupac ne plati, prijavite neuspelu dostavu.`,
          ],
        });
      }
      const now = this.clock.now();
      const shiftDate = toDbDate(localDateOf(now));
      const shift = await tx.driverCashShift.upsert({
        where: { driverUserId_shiftDate: { driverUserId: driverId, shiftDate } },
        create: { driverUserId: driverId, shiftDate },
        update: {},
      });
      if (shift.status !== 'OPEN')
        throw wrongState('Smena gotovine je već predata; javite dispečeru.');
      const ledger = await tx.financialLedgerEntry.create({
        data: {
          orderId: shipment.orderId,
          type: 'COD_COLLECTION',
          amount: due.toFixed(2),
          note: `Pouzeće naplatio vozač (ruta ${route.code})`,
        },
      });
      await tx.driverCashCollection.create({
        data: {
          shipmentId: shipment.id,
          orderId: shipment.orderId,
          routeId: route.id,
          driverUserId: driverId,
          shiftId: shift.id,
          amount: due.toFixed(2),
          collectedAt: now,
        },
      });
      await tx.order.update({
        where: { id: shipment.orderId },
        data: { paymentStatus: 'COD_COLLECTED', version: { increment: 1 } },
      });
      // Sale at delivery: a normal receipt for the cash taken.
      await this.fiscal.enqueue(tx, {
        orderId: shipment.orderId,
        type: 'NORMAL_SALE',
        amount: due,
        dedupeKey: `cod:${shipment.id}`,
      });
      await tx.orderEvent.create({
        data: {
          orderId: shipment.orderId,
          type: 'COD_COLLECTED',
          data: { amount: due.toFixed(2), routeCode: route.code, ledgerEntryId: ledger.id },
          actorUserId: driverId,
        },
      });
      await this.audit.record(
        {
          action: 'cod.collect',
          entityType: 'Order',
          entityId: shipment.orderId,
          actorUserId: driverId,
          after: { amount: due.toFixed(2), shipmentId: shipment.id },
          request: req,
        },
        tx,
      );
      return route.id;
    });
    return this.route(driverId, routeId);
  }

  /** Handover of every box at the stop. */
  async deliver(driverId: string, stopId: string, req: Request) {
    const routeId = await this.prisma.$transaction(async (tx) => {
      const { route, stop } = await this.lockStop(tx, driverId, stopId);
      if (route.status !== 'IN_PROGRESS') throw wrongState('Ruta nije u toku.');
      if (stop.status === 'COMPLETED') return route.id;
      if (stop.status === 'FAILED') throw wrongState('Stajalište je označeno kao neuspelo.');
      const now = this.clock.now();
      const boxes = stop.shipments.filter((s) => s.status === 'OUT_FOR_DELIVERY');
      for (const s of boxes) {
        if (
          dec(s.codAmount).gt(0) &&
          !s.collection &&
          (await codOutstanding(tx, s.orderId)).gt(0)
        ) {
          throw new AppException('COD_REQUIRED', HttpStatus.UNPROCESSABLE_ENTITY);
        }
        const expired = (s.manifest?.units ?? []).some(
          (u) => u.status === 'VERIFIED' && u.useByAt && u.useByAt <= now,
        );
        if (expired)
          throw blocked(
            'Obroku je istekao rok upotrebe — ne predajte ga; prijavite neuspelu dostavu.',
          );
      }
      const minute = localMinute(now);
      for (const s of boxes) {
        const sameDay = localDateOf(now) === fromDbDate(s.dispatchDate);
        await tx.deliveryBatch.update({
          where: { id: s.id },
          data: {
            status: 'DELIVERED',
            deliveredAt: now,
            onTime: sameDay && isOnTime(minute, s.windowStartMinute, s.windowEndMinute),
            version: { increment: 1 },
          },
        });
        await tx.packageUnit.updateMany({
          where: { manifestId: s.manifestId!, status: 'VERIFIED' },
          data: { status: 'DELIVERED' },
        });
        await tx.orderEvent.create({
          data: {
            orderId: s.orderId,
            type: 'DELIVERED',
            data: {
              shipmentId: s.id,
              dispatchDate: fromDbDate(s.dispatchDate),
              routeCode: route.code,
            },
            actorUserId: driverId,
          },
        });
        await this.closeSubscriptionIfDone(tx, s.subscriptionId);
      }
      await tx.deliveryStop.update({
        where: { id: stopId },
        data: { status: 'COMPLETED', arrivedAt: stop.arrivedAt ?? now, completedAt: now },
      });
      await this.completeRouteIfDone(tx, route.id);
      await this.audit.record(
        {
          action: 'delivery.deliver',
          entityType: 'DeliveryStop',
          entityId: stopId,
          actorUserId: driverId,
          after: { shipments: boxes.map((b) => b.id) },
          request: req,
        },
        tx,
      );
      return route.id;
    });
    await this.routes.refreshLiveSafe(routeId);
    return this.route(driverId, routeId);
  }

  /** Failed stop: boxes come back (RETURNED) with an exception for the dispatcher. */
  async fail(driverId: string, stopId: string, dto: FailStopDto, req: Request) {
    const routeId = await this.prisma.$transaction(async (tx) => {
      const { route, stop } = await this.lockStop(tx, driverId, stopId);
      if (!['PLANNED', 'IN_PROGRESS'].includes(route.status)) throw wrongState('Ruta je završena.');
      if (['COMPLETED', 'FAILED'].includes(stop.status))
        throw wrongState('Stajalište je završeno.');
      if (route.status === 'PLANNED' && dto.type !== 'MISSING_PACKAGE' && dto.type !== 'DAMAGED') {
        throw wrongState('Pre polaska se prijavljuje samo kutija koja nedostaje ili je oštećena.');
      }
      const now = this.clock.now();
      const open = stop.shipments.filter(
        (s) => !['DELIVERED', 'FAILED', 'CANCELLED'].includes(s.status),
      );
      for (const s of open) {
        await tx.deliveryBatch.update({
          where: { id: s.id },
          data: { status: 'FAILED', failedAt: now, version: { increment: 1 } },
        });
        if (s.manifestId) {
          await tx.packageUnit.updateMany({
            where: { manifestId: s.manifestId, status: 'VERIFIED' },
            data: { status: 'RETURNED' },
          });
        }
        const exception = await tx.deliveryException.create({
          data: {
            shipmentId: s.id,
            stopId,
            type: dto.type,
            note: dto.note?.trim() || null,
            createdById: driverId,
          },
        });
        await this.notifications.deliveryFailed(tx, s.id, exception.id, dto.type);
        await tx.orderEvent.create({
          data: {
            orderId: s.orderId,
            type: 'DELIVERY_FAILED',
            data: { shipmentId: s.id, reason: dto.type, routeCode: route.code },
            actorUserId: driverId,
          },
        });
      }
      await tx.deliveryStop.update({
        where: { id: stopId },
        data: {
          status: 'FAILED',
          arrivedAt: stop.arrivedAt ?? (route.status === 'IN_PROGRESS' ? now : null),
          completedAt: now,
        },
      });
      // Cash owed moves to the order's next open box, if any.
      for (const orderId of new Set(open.map((s) => s.orderId)))
        await this.dispatch.assignCod(tx, orderId);
      await this.completeRouteIfDone(tx, route.id);
      await this.audit.record(
        {
          action: 'delivery.fail',
          entityType: 'DeliveryStop',
          entityId: stopId,
          actorUserId: driverId,
          after: dto,
          request: req,
        },
        tx,
      );
      return route.id;
    });
    await this.routes.refreshLiveSafe(routeId);
    return this.route(driverId, routeId);
  }

  private async completeRouteIfDone(tx: TDb, routeId: string) {
    const route = await tx.deliveryRoute.findUniqueOrThrow({ where: { id: routeId } });
    if (route.status !== 'IN_PROGRESS') return;
    const open = await tx.deliveryStop.count({
      where: { routeId, status: { in: ['PENDING', 'ARRIVED'] } },
    });
    if (open === 0) {
      await tx.deliveryRoute.update({
        where: { id: routeId },
        data: { status: 'COMPLETED', completedAt: this.clock.now(), version: { increment: 1 } },
      });
    }
  }

  /**
   * A subscription is complete when every meal day it holds was delivered and no entitlement
   * is left to schedule (spec exit check: the order closes).
   */
  private async closeSubscriptionIfDone(tx: TDb, subscriptionId: string) {
    const sub = await tx.subscription.findUniqueOrThrow({ where: { id: subscriptionId } });
    if (sub.status !== 'ACTIVE') return;
    const balance = await tx.entitlementEntry.aggregate({
      where: { subscriptionId },
      _sum: { quantity: true },
    });
    if ((balance._sum.quantity ?? 0) > 0) return;
    const days = await tx.consumptionDay.findMany({
      where: { subscriptionId, status: { in: [...ACTIVE_DAY_STATUSES] } },
      select: { localDate: true },
    });
    const shipments = await tx.deliveryBatch.findMany({
      where: { subscriptionId, status: { not: 'CANCELLED' } },
    });
    const done = days.every((d) => {
      const date = fromDbDate(d.localDate);
      const carrying = shipments.filter((s) =>
        s.consumptionDates.some((c) => fromDbDate(c) === date),
      );
      return carrying.length > 0 && carrying.every((s) => s.status === 'DELIVERED');
    });
    if (!done) return;
    await tx.subscription.update({
      where: { id: subscriptionId },
      data: { status: 'COMPLETED', version: { increment: 1 } },
    });
    // Prepaid orders: the final receipt closes the advance once everything was delivered.
    const order = await tx.order.findUniqueOrThrow({ where: { id: sub.orderId } });
    if (order.paymentMethod !== 'COD') {
      const ledger = await tx.financialLedgerEntry.findMany({ where: { orderId: order.id } });
      const paid = ledger
        .filter((l) => l.type === 'CAPTURE')
        .reduce((acc, l) => acc.plus(dec(l.amount)), dec(0))
        .minus(
          ledger
            .filter((l) => l.type === 'REFUND')
            .reduce((acc, l) => acc.plus(dec(l.amount)), dec(0)),
        );
      if (paid.gt(0)) {
        await this.fiscal.enqueue(tx, {
          orderId: order.id,
          type: 'NORMAL_SALE',
          amount: paid,
          dedupeKey: `final:${order.id}`,
          label: `Konačni račun za ${order.number} (zatvara avans)`,
        });
      }
    }
    await tx.orderEvent.create({
      data: { orderId: sub.orderId, type: 'SUBSCRIPTION_COMPLETED', data: { days: days.length } },
    });
  }

  // ── Cash shift ──────────────────────────────────────────────────────────────

  async cashShift(driverId: string, date?: string): Promise<CashShiftDto> {
    const day = (date && isLocalDate(date) ? date : this.today()) as TLocalDate;
    return shiftView(this.prisma, driverId, day);
  }

  async submitShift(driverId: string, dto: SubmitCashShiftDto, req: Request) {
    const day = (dto.date && isLocalDate(dto.date) ? dto.date : this.today()) as TLocalDate;
    await this.prisma.$transaction(async (tx) => {
      const shift = await tx.driverCashShift.upsert({
        where: { driverUserId_shiftDate: { driverUserId: driverId, shiftDate: toDbDate(day) } },
        create: { driverUserId: driverId, shiftDate: toDbDate(day) },
        update: {},
      });
      if (shift.status !== 'OPEN') throw wrongState('Smena je već predata.');
      await tx.driverCashShift.update({
        where: { id: shift.id },
        data: {
          status: 'SUBMITTED',
          driverCountedAmount: dto.countedAmount,
          driverNote: dto.note?.trim() || null,
          submittedAt: this.clock.now(),
        },
      });
      await this.audit.record(
        {
          action: 'cash.submit',
          entityType: 'DriverCashShift',
          entityId: shift.id,
          actorUserId: driverId,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return shiftView(this.prisma, driverId, day);
  }
}

/** A driver's day: collections, expected total, counts and open stops. */
export const shiftView = async (
  db: TDb,
  driverId: string,
  day: TLocalDate,
): Promise<CashShiftDto> => {
  const driver = await db.user.findUniqueOrThrow({
    where: { id: driverId },
    include: { customerProfile: true },
  });
  const shift = await db.driverCashShift.findUnique({
    where: { driverUserId_shiftDate: { driverUserId: driverId, shiftDate: toDbDate(day) } },
    include: {
      collections: {
        include: {
          route: true,
          shipment: {
            include: {
              subscription: {
                include: { order: true, user: { include: { customerProfile: true } } },
              },
            },
          },
        },
        orderBy: { collectedAt: 'asc' },
      },
    },
  });
  const openStops = await db.deliveryStop.count({
    where: {
      status: { in: ['PENDING', 'ARRIVED'] },
      route: {
        driverUserId: driverId,
        dispatchDate: toDbDate(day),
        status: { in: ['PLANNED', 'IN_PROGRESS'] },
      },
    },
  });
  const collections = shift?.collections ?? [];
  const expected = collections.reduce((acc, c) => acc.plus(dec(c.amount)), dec(0));
  return {
    id: shift?.id ?? null,
    driverUserId: driverId,
    driverName: driver.customerProfile?.displayName ?? driver.email,
    shiftDate: day,
    status: shift?.status ?? 'OPEN',
    expectedAmount: expected.toFixed(2),
    driverCountedAmount: shift?.driverCountedAmount
      ? dec(shift.driverCountedAmount).toFixed(2)
      : null,
    driverNote: shift?.driverNote ?? null,
    countedAmount: shift?.countedAmount ? dec(shift.countedAmount).toFixed(2) : null,
    discrepancy: shift?.discrepancy ? dec(shift.discrepancy).toFixed(2) : null,
    reconcileNote: shift?.reconcileNote ?? null,
    reconciledAt: shift?.reconciledAt?.toISOString() ?? null,
    openStops,
    collections: collections.map((c) => ({
      orderNumber: c.shipment.subscription.order.number,
      customer:
        c.shipment.subscription.user.customerProfile?.displayName ??
        c.shipment.subscription.user.email,
      amount: dec(c.amount).toFixed(2),
      collectedAt: c.collectedAt.toISOString(),
      routeCode: c.route.code,
    })),
  };
};
