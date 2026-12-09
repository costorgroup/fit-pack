import { randomInt } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { Clock } from '../../common/time/clock.js';
import { fromDbDate, toDbDate, type TLocalDate } from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { dec } from '../catalog/calc/decimal.js';
import {
  addressKey,
  estimateArrivals,
  orderStops,
  SERVICE_MINUTES,
  simulate,
  type TStart,
  type TStopInput,
} from './calc/routing.js';
import { splitBetweenDrivers } from './calc/assignment.js';
import { driverStats } from './calc/driver-stats.js';
import { DispatchService } from './dispatch.service.js';
import type {
  AssignRouteDto,
  CreateVehicleDto,
  DriverDto,
  PlanRoutesDto,
  RouteDto,
  UpsertDriverDto,
  VehicleDto,
} from './dto/delivery.dto.js';
import { type IMapProvider, MAP_PROVIDER, type TPoint } from './map/map-provider.js';
import { addressLabel, atMinute, loadRoutes, minuteOn, type TAddressSnapshot } from './view.js';

type TDb = Prisma.TransactionClient;
const TX = { timeout: 60_000, maxWait: 10_000 } as const;
const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const conflict = (message: string) => new AppException('CONFLICT', HttpStatus.CONFLICT, message);
const blocked = (message: string) =>
  new AppException('DELIVERY_BLOCKED', HttpStatus.UNPROCESSABLE_ENTITY, message);

const routeWithStops = {
  kitchen: true,
  stops: { orderBy: { sequence: 'asc' }, include: { shipments: true } },
} satisfies Prisma.DeliveryRouteInclude;
type TRouteWithStops = Prisma.DeliveryRouteGetPayload<{ include: typeof routeWithStops }>;

/** A stop's window: the intersection of its boxes' windows within the route's window. */
const stopWindow = (
  route: { windowStartMinute: number; windowEndMinute: number },
  stop: { id: string; shipments: { windowStartMinute: number; windowEndMinute: number }[] },
): TStopInput => ({
  key: stop.id,
  windowStart: Math.max(route.windowStartMinute, ...stop.shipments.map((x) => x.windowStartMinute)),
  windowEnd: Math.min(route.windowEndMinute, ...stop.shipments.map((x) => x.windowEndMinute)),
});

const pointOf = (x: { lat: unknown; lng: unknown }): TPoint => ({
  lat: Number(x.lat),
  lng: Number(x.lng),
});

/**
 * Route planning (spec §11.3–11.4, §15.6, ADR 012): a dispatcher plans routes per dispatch
 * date and two-hour window from ready-or-planned boxes, boxes at one address share a stop,
 * stops are ordered by cheapest insertion over the map provider's travel matrix, and every
 * estimate that falls outside its window is flagged. Manual reorder recomputes the estimates.
 */
@Injectable()
export class RoutesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly dispatch: DispatchService,
    @Inject(MAP_PROVIDER) private readonly map: IMapProvider,
    private readonly clock: Clock,
  ) {}

  private readonly logger = new Logger('Routes');

  /** Writes order, estimated arrivals, breaches, distance and departure for a route. */
  private async estimate(tx: TDb, routeId: string, orderedStopIds?: readonly string[]) {
    const route = await tx.deliveryRoute.findUniqueOrThrow({
      where: { id: routeId },
      include: {
        kitchen: true,
        stops: { orderBy: { sequence: 'asc' }, include: { shipments: true } },
      },
    });
    const stops = orderedStopIds
      ? orderedStopIds.map((id) => route.stops.find((s) => s.id === id)!)
      : route.stops;
    const points: TPoint[] = [
      { lat: Number(route.kitchen.lat), lng: Number(route.kitchen.lng) },
      ...stops.map((s) => ({ lat: Number(s.lat), lng: Number(s.lng) })),
    ];
    const matrix = await this.map.matrix(points);
    const inputs: TStopInput[] = stops.map((s) => ({
      key: s.id,
      windowStart: Math.max(
        route.windowStartMinute,
        ...s.shipments.map((x) => x.windowStartMinute),
      ),
      windowEnd: Math.min(route.windowEndMinute, ...s.shipments.map((x) => x.windowEndMinute)),
    }));
    const r = estimateArrivals(
      inputs,
      inputs.map((_, i) => i),
      matrix,
    );
    for (const [i, eta] of r.etas.entries()) {
      await tx.deliveryStop.update({
        where: { id: eta.key },
        data: {
          sequence: i + 1,
          etaAt: atMinute(route.dispatchDate, eta.etaMinute),
          windowBreach: eta.breach,
        },
      });
    }
    await tx.deliveryRoute.update({
      where: { id: routeId },
      data: {
        plannedDistanceKm: r.distanceKm.toFixed(2),
        plannedDepartureAt: stops.length ? atMinute(route.dispatchDate, r.departureMinute) : null,
        mapProvider: matrix.source ?? this.map.name,
        version: { increment: 1 },
      },
    });
  }

  /** Active drivers chosen for a planning run, in the order given (ADR 027). */
  private async planningDrivers(cityId: string, ids: readonly string[] = []) {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return [];
    const users = await this.prisma.user.findMany({
      where: { id: { in: unique } },
      include: {
        driverProfile: { include: { defaultVehicle: true } },
        roles: { include: { role: true } },
      },
    });
    const usable = users.filter(
      (u) =>
        u.roles.some((r) => r.role.code === 'DRIVER') &&
        u.driverProfile?.isActive &&
        u.driverProfile.cityId === cityId,
    );
    if (usable.length !== unique.length) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        driverUserIds: [
          'Svi izabrani moraju biti aktivni vozači grada ove kuhinje (Vozači → aktiviraj).',
        ],
      });
    }
    // Larger default vehicles first: they take the busiest routes.
    return usable.sort(
      (a, b) =>
        (b.driverProfile?.defaultVehicle?.capacityParcels ?? 0) -
        (a.driverProfile?.defaultVehicle?.capacityParcels ?? 0),
    );
  }

  /**
   * Plans routes for a dispatch date (ADR 012/015/027). Boxes without a route are grouped per
   * window (or overlapping windows), one stop per address. With drivers chosen, the stops of
   * each wave are split between them by neighbourhood so the total driving is as short as
   * possible, each route is ordered, and drivers (with their default vehicle when it fits) are
   * assigned. More stops than drivers × max stops yield extra routes without a driver.
   */
  async plan(dto: PlanRoutesDto, actorId: string, req: Request): Promise<RouteDto[]> {
    const kitchen = await this.prisma.kitchen.findUnique({ where: { id: dto.kitchenId } });
    if (!kitchen) throw notFound();
    const date = dto.date as TLocalDate;
    const drivers = await this.planningDrivers(await this.cityOf(dto.kitchenId), dto.driverUserIds);
    const created = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`dispatch:${kitchen.id}:${date}`}))`;
      await this.dispatch.sync(tx, kitchen.id, date);
      const open = await tx.deliveryBatch.findMany({
        where: {
          kitchenId: kitchen.id,
          dispatchDate: toDbDate(date),
          status: {
            in: dto.readyOnly ? ['READY_FOR_DISPATCH'] : ['PLANNED', 'READY_FOR_DISPATCH'],
          },
          stopId: null,
        },
        orderBy: { createdAt: 'asc' },
      });
      const windows = new Map<string, typeof open>();
      for (const s of open) {
        const key = `${s.windowStartMinute}-${s.windowEndMinute}`;
        windows.set(key, [...(windows.get(key) ?? []), s]);
      }
      // One wave per window, or overlapping windows (18–20 with 19–21) in one van (ADR 015).
      const waves: (typeof open)[] = [];
      let waveEnd = -1;
      for (const w of [...windows.values()].sort(
        (a, b) =>
          a[0]!.windowStartMinute - b[0]!.windowStartMinute ||
          a[0]!.windowEndMinute - b[0]!.windowEndMinute,
      )) {
        if (dto.combineWindows && waves.length > 0 && w[0]!.windowStartMinute < waveEnd) {
          waves[waves.length - 1]!.push(...w);
          waveEnd = Math.max(waveEnd, w[0]!.windowEndMinute);
        } else {
          waves.push([...w]);
          waveEnd = w[0]!.windowEndMinute;
        }
      }
      const existing = await tx.deliveryRoute.count({
        where: { kitchenId: kitchen.id, dispatchDate: toDbDate(date) },
      });
      const suffix = Array.from(
        { length: 3 },
        () => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[randomInt(32)],
      ).join('');
      const ids: string[] = [];
      let n = existing;
      for (const shipments of waves) {
        // One stop per address and window; several boxes there share it.
        const stops = new Map<string, typeof shipments>();
        for (const s of shipments) {
          const a = s.addressSnapshot as TAddressSnapshot;
          const key = `${s.windowStartMinute}-${s.windowEndMinute}|${addressKey({
            street: a.street,
            houseNumber: a.houseNumber,
            lat: Number(s.lat),
            lng: Number(s.lng),
          })}`;
          stops.set(key, [...(stops.get(key) ?? []), s]);
        }
        const groups = [...stops.values()];
        const matrix = await this.map.matrix([
          { lat: Number(kitchen.lat), lng: Number(kitchen.lng) },
          ...groups.map((g) => ({ lat: Number(g[0]!.lat), lng: Number(g[0]!.lng) })),
        ]);
        // Neighbourhoods per driver, then the best order inside each route (ADR 027).
        const split = splitBetweenDrivers(
          groups.map((g, i) => ({
            key: String(i),
            windowStart: g[0]!.windowStartMinute,
            windowEnd: g[0]!.windowEndMinute,
          })),
          matrix,
          drivers.length,
          dto.maxStops,
        );
        // The busiest route goes to the driver with the largest default vehicle.
        const byBoxes = [...split].sort(
          (a, b) =>
            b.reduce((x, t) => x + groups[t]!.length, 0) -
            a.reduce((x, t) => x + groups[t]!.length, 0),
        );
        for (const [r, order] of byBoxes.entries()) {
          n += 1;
          const chunk = order.flatMap((t) => groups[t]!);
          const driver = drivers[r] ?? null;
          const van = driver?.driverProfile?.defaultVehicle;
          const vehicleFits =
            !!van && van.isActive && van.refrigerated && van.capacityParcels >= chunk.length;
          const route = await tx.deliveryRoute.create({
            data: {
              code: `R${date.slice(2).replaceAll('-', '')}-${suffix}-${String(n).padStart(2, '0')}`,
              kitchenId: kitchen.id,
              dispatchDate: toDbDate(date),
              windowStartMinute: Math.min(...chunk.map((x) => x.windowStartMinute)),
              windowEndMinute: Math.max(...chunk.map((x) => x.windowEndMinute)),
              mapProvider: matrix.source ?? this.map.name,
              driverUserId: driver?.id ?? null,
              vehicleId: vehicleFits ? van.id : null,
              createdById: actorId,
            },
          });
          for (const [i, g] of order.map((t) => groups[t]!).entries()) {
            const stop = await tx.deliveryStop.create({
              data: {
                routeId: route.id,
                sequence: i + 1,
                lat: g[0]!.lat,
                lng: g[0]!.lng,
                addressLabel: addressLabel(g[0]!.addressSnapshot as TAddressSnapshot),
              },
            });
            await tx.deliveryBatch.updateMany({
              where: { id: { in: g.map((s) => s.id) } },
              data: { stopId: stop.id },
            });
          }
          await this.estimate(tx, route.id);
          ids.push(route.id);
        }
      }
      return ids;
    }, TX);
    await this.audit.record({
      action: 'delivery.plan_routes',
      entityType: 'Kitchen',
      entityId: kitchen.id,
      actorUserId: actorId,
      after: {
        date,
        routes: created.length,
        maxStops: dto.maxStops,
        combineWindows: !!dto.combineWindows,
        drivers: drivers.map((d) => d.id),
      },
      request: req,
    });
    return this.list(kitchen.id, date);
  }

  // ── Live estimates and re-optimisation (ADR 015) ────────────────────────────

  /**
   * Where the courier leaves from next, and when: the stop they are at (after service), else
   * the last finished stop (or the kitchen) at the time it was finished — the first arrival
   * is then never before now, because the courier is still on the way.
   */
  private origin(
    route: TRouteWithStops,
    now: Date,
  ): { point: TPoint; start: Omit<TStart, 'index'> } {
    const nowMinute = minuteOn(route.dispatchDate, now);
    const arrived = route.stops.find((s) => s.status === 'ARRIVED');
    if (arrived) {
      const since = minuteOn(route.dispatchDate, arrived.arrivedAt ?? now);
      return {
        point: pointOf(arrived),
        start: { minute: Math.max(nowMinute, since + SERVICE_MINUTES) },
      };
    }
    const done = route.stops
      .filter((s) => s.completedAt && (s.status === 'COMPLETED' || s.status === 'FAILED'))
      .sort((a, b) => a.completedAt!.getTime() - b.completedAt!.getTime());
    const last = done[done.length - 1];
    return {
      point: last ? pointOf(last) : pointOf(route.kitchen),
      start: {
        minute: minuteOn(route.dispatchDate, last?.completedAt ?? route.startedAt ?? now),
        notBefore: nowMinute,
      },
    };
  }

  /**
   * Re-estimates the remaining stops of a running route from the courier's progress. The
   * travel matrix is fetched outside any transaction; planned ETAs stay as they were (they
   * are the plan that on-time reporting compares against).
   */
  async refreshLive(routeId: string): Promise<void> {
    const route = await this.prisma.deliveryRoute.findUnique({
      where: { id: routeId },
      include: routeWithStops,
    });
    if (!route || route.status !== 'IN_PROGRESS') return;
    const now = this.clock.now();
    const pending = route.stops.filter((s) => s.status === 'PENDING');
    const { point, start } = this.origin(route, now);
    const matrix = await this.map.matrix([point, ...pending.map(pointOf)]);
    const inputs = pending.map((s) => stopWindow(route, s));
    const sim = simulate(
      inputs,
      inputs.map((_, i) => i),
      matrix,
      { index: 0, ...start },
    );
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "delivery_route" WHERE "id" = ${routeId}::uuid FOR UPDATE`;
      const current = await tx.deliveryRoute.findUnique({ where: { id: routeId } });
      if (current?.status !== 'IN_PROGRESS') return;
      for (const eta of sim.etas) {
        await tx.deliveryStop.updateMany({
          where: { id: eta.key, status: 'PENDING' },
          data: { liveEtaAt: atMinute(route.dispatchDate, eta.etaMinute), liveLate: eta.breach },
        });
      }
      for (const s of route.stops.filter((x) => x.status === 'ARRIVED' && x.arrivedAt)) {
        const w = stopWindow(route, s);
        await tx.deliveryStop.update({
          where: { id: s.id },
          data: {
            liveEtaAt: s.arrivedAt,
            liveLate: minuteOn(route.dispatchDate, s.arrivedAt!) > w.windowEnd,
          },
        });
      }
      await tx.deliveryRoute.update({
        where: { id: routeId },
        data: {
          etaUpdatedAt: now,
          liveEtaSource: matrix.source ?? this.map.name,
          projectedEndAt: atMinute(
            route.dispatchDate,
            Math.round(pending.length ? sim.endMinute : start.minute),
          ),
        },
      });
    });
  }

  /** Live refresh for callers that must not fail because of it (driver actions, the job). */
  async refreshLiveSafe(routeId: string) {
    try {
      await this.refreshLive(routeId);
    } catch (error) {
      this.logger.warn(
        `Live ETA for route ${routeId} failed: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  /** Every running route (the in-process job, every few minutes). */
  async refreshRunning() {
    const routes = await this.prisma.deliveryRoute.findMany({
      where: { status: 'IN_PROGRESS' },
      select: { id: true },
    });
    for (const r of routes) await this.refreshLiveSafe(r.id);
    return routes.length;
  }

  /**
   * Best order for what is left: before departure every stop from the kitchen; on the road
   * only stops not yet visited, from the courier's position and time. Finished stops and the
   * stop the courier is at keep their place. `driverId` limits it to that driver's route.
   */
  async reoptimize(
    id: string,
    actorId: string,
    req: Request,
    driverId?: string,
  ): Promise<{ before: string[]; after: string[] }> {
    const route = await this.prisma.deliveryRoute.findUnique({
      where: { id },
      include: routeWithStops,
    });
    if (!route || (driverId && route.driverUserId !== driverId)) throw notFound();
    if (route.status !== 'PLANNED' && route.status !== 'IN_PROGRESS') {
      throw conflict('Ruta je završena ili otkazana.');
    }
    const live = route.status === 'IN_PROGRESS';
    const pending = live ? route.stops.filter((s) => s.status === 'PENDING') : route.stops;
    const fixed = live ? route.stops.filter((s) => s.status !== 'PENDING') : [];
    const now = this.clock.now();
    const origin = live ? this.origin(route, now) : null;
    const matrix = await this.map.matrix([
      origin?.point ?? pointOf(route.kitchen),
      ...pending.map(pointOf),
    ]);
    const inputs = pending.map((s) => stopWindow(route, s));
    const order = orderStops(inputs, matrix, origin ? { index: 0, ...origin.start } : undefined);
    const after = [
      ...fixed.sort((a, b) => Number(a.status === 'ARRIVED') - Number(b.status === 'ARRIVED')),
      ...order.map((i) => pending[i]!),
    ].map((s) => s.id);
    const before = route.stops.map((s) => s.id);

    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "delivery_route" WHERE "id" = ${id}::uuid FOR UPDATE`;
      const current = await tx.deliveryRoute.findUniqueOrThrow({
        where: { id },
        include: { stops: true },
      });
      const stillPending = current.stops
        .filter((s) => (live ? s.status === 'PENDING' : true))
        .map((s) => s.id)
        .sort();
      if (
        current.status !== route.status ||
        stillPending.join() !==
          pending
            .map((s) => s.id)
            .sort()
            .join()
      ) {
        throw conflict('Ruta se u međuvremenu promenila; pokušajte ponovo.');
      }
      if (live) {
        for (const [i, stopId] of after.entries()) {
          await tx.deliveryStop.update({ where: { id: stopId }, data: { sequence: i + 1 } });
        }
        await tx.deliveryRoute.update({ where: { id }, data: { version: { increment: 1 } } });
      } else {
        await this.estimate(tx, id, after);
      }
      await this.audit.record(
        {
          action: 'delivery.reoptimize_route',
          entityType: 'DeliveryRoute',
          entityId: id,
          actorUserId: actorId,
          before: { stopIds: before },
          after: { stopIds: after, live, source: matrix.source ?? this.map.name },
          request: req,
        },
        tx,
      );
    }, TX);
    if (live) await this.refreshLiveSafe(id);
    return { before, after };
  }

  list = (kitchenId: string, date: TLocalDate) =>
    loadRoutes(this.prisma, {
      kitchenId,
      dispatchDate: toDbDate(date),
      status: { not: 'CANCELLED' },
    });

  async route(id: string): Promise<RouteDto> {
    const [route] = await loadRoutes(this.prisma, { id });
    if (!route) throw notFound();
    return route;
  }

  private async lockPlanned(tx: TDb, id: string) {
    await tx.$queryRaw`SELECT "id" FROM "delivery_route" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const route = await tx.deliveryRoute.findUnique({
      where: { id },
      include: { stops: { include: { shipments: true } } },
    });
    if (!route) throw notFound();
    if (route.status !== 'PLANNED') throw conflict('Ruta je već krenula ili je završena.');
    return route;
  }

  /** Driver and vehicle: a refrigerated vehicle with room for every box, an active driver. */
  async assign(id: string, dto: AssignRouteDto, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const route = await this.lockPlanned(tx, id);
      const driver = await tx.user.findUnique({
        where: { id: dto.driverUserId },
        include: { driverProfile: true, roles: { include: { role: true } } },
      });
      if (!driver || !driver.roles.some((r) => r.role.code === 'DRIVER')) {
        throw blocked('Izabrani korisnik nije vozač.');
      }
      if (!driver.driverProfile?.isActive)
        throw blocked('Vozač nije aktivan (Vozači → aktiviraj).');
      const cityId = await this.cityOf(route.kitchenId);
      if (driver.driverProfile.cityId !== cityId) throw blocked('Vozač radi u drugom gradu.');
      const vehicle = await tx.vehicle.findUnique({ where: { id: dto.vehicleId } });
      if (!vehicle?.isActive) throw blocked('Vozilo nije aktivno.');
      if (vehicle.cityId !== cityId) throw blocked('Vozilo pripada drugom gradu.');
      if (!vehicle.refrigerated) throw blocked('Obroci se prevoze samo rashlađenim vozilom.');
      const boxes = route.stops.reduce((n, s) => n + s.shipments.length, 0);
      if (boxes > vehicle.capacityParcels) {
        throw blocked(`Vozilo prima ${vehicle.capacityParcels} kutija, a ruta ima ${boxes}.`);
      }
      await tx.deliveryRoute.update({
        where: { id },
        data: { driverUserId: driver.id, vehicleId: vehicle.id, version: { increment: 1 } },
      });
      await this.audit.record(
        {
          action: 'delivery.assign_route',
          entityType: 'DeliveryRoute',
          entityId: id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.route(id);
  }

  async reorder(id: string, stopIds: readonly string[], actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const route = await this.lockPlanned(tx, id);
      const own = new Set(route.stops.map((s) => s.id));
      if (
        stopIds.length !== own.size ||
        new Set(stopIds).size !== own.size ||
        stopIds.some((s) => !own.has(s))
      ) {
        throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
          stopIds: ['Navedite svako stajalište rute tačno jednom.'],
        });
      }
      await this.estimate(tx, id, stopIds);
      await this.audit.record(
        {
          action: 'delivery.reorder_route',
          entityType: 'DeliveryRoute',
          entityId: id,
          actorUserId: actorId,
          after: { stopIds },
          request: req,
        },
        tx,
      );
    }, TX);
    return this.route(id);
  }

  /** Cancels a route that has not started; its boxes return to planning. */
  async cancel(id: string, reason: string, actorId: string, req: Request) {
    await this.prisma.$transaction(async (tx) => {
      const route = await this.lockPlanned(tx, id);
      const shipmentIds = route.stops.flatMap((s) => s.shipments.map((x) => x.id));
      const scanned = await tx.deliveryScan.count({ where: { routeId: id, type: 'PICKUP' } });
      if (scanned > 0) throw conflict('Kutije su već utovarene; ruta se ne može otkazati.');
      await tx.deliveryBatch.updateMany({
        where: { id: { in: shipmentIds } },
        data: { stopId: null },
      });
      await tx.deliveryRoute.update({
        where: { id },
        data: { status: 'CANCELLED', version: { increment: 1 } },
      });
      await this.audit.record(
        {
          action: 'delivery.cancel_route',
          entityType: 'DeliveryRoute',
          entityId: id,
          actorUserId: actorId,
          reason,
          request: req,
        },
        tx,
      );
    });
  }

  // ── Drivers and vehicles ────────────────────────────────────────────────────

  private async cityOf(kitchenId: string) {
    const kitchen = await this.prisma.kitchen.findUnique({ where: { id: kitchenId } });
    if (!kitchen) throw notFound();
    return kitchen.cityId;
  }

  async vehicles(kitchenId: string): Promise<VehicleDto[]> {
    const cityId = await this.cityOf(kitchenId);
    const rows = await this.prisma.vehicle.findMany({
      where: { cityId },
      orderBy: { code: 'asc' },
    });
    return rows.map((v) => ({
      id: v.id,
      code: v.code,
      name: v.name,
      capacityParcels: v.capacityParcels,
      refrigerated: v.refrigerated,
      maxTempC: v.maxTempC ? dec(v.maxTempC).toFixed(1) : null,
      isActive: v.isActive,
    }));
  }

  async createVehicle(kitchenId: string, dto: CreateVehicleDto, actorId: string, req: Request) {
    const cityId = await this.cityOf(kitchenId);
    if (dto.refrigerated && !dto.maxTempC) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        maxTempC: ['Za rashlađeno vozilo upišite najvišu dozvoljenu temperaturu.'],
      });
    }
    if (await this.prisma.vehicle.findUnique({ where: { code: dto.code } })) {
      throw conflict('Vozilo sa ovom oznakom već postoji.');
    }
    const v = await this.prisma.vehicle.create({
      data: {
        cityId,
        code: dto.code,
        name: dto.name.trim(),
        capacityParcels: dto.capacityParcels,
        refrigerated: dto.refrigerated,
        maxTempC: dto.refrigerated ? dto.maxTempC! : null,
      },
    });
    await this.audit.record({
      action: 'vehicle.create',
      entityType: 'Vehicle',
      entityId: v.id,
      actorUserId: actorId,
      after: dto,
      request: req,
    });
    return this.vehicles(kitchenId);
  }

  /** Drivers of the kitchen's city, plus driver accounts not yet activated anywhere. */
  async drivers(kitchenId: string): Promise<DriverDto[]> {
    const cityId = await this.cityOf(kitchenId);
    const users = await this.prisma.user.findMany({
      where: {
        roles: { some: { role: { code: 'DRIVER' } } },
        status: 'ACTIVE',
        OR: [{ driverProfile: null }, { driverProfile: { cityId } }],
      },
      include: { customerProfile: true, driverProfile: true },
      orderBy: { email: 'asc' },
    });
    const stats = await this.stats(users.map((u) => u.id));
    return users.map((u) => ({
      userId: u.id,
      name: u.customerProfile?.displayName ?? u.email,
      email: u.email,
      isActive: u.driverProfile?.isActive ?? false,
      hasProfile: !!u.driverProfile,
      defaultVehicleId: u.driverProfile?.defaultVehicleId ?? null,
      stats: stats.get(u.id)!,
    }));
  }

  static readonly STATS_DAYS = 30;

  /** Indicators per driver over the last 30 days of started routes (ADR 027). */
  async stats(driverIds: readonly string[]) {
    const since = new Date(this.clock.now().getTime() - RoutesService.STATS_DAYS * 86_400_000);
    const routes = await this.prisma.deliveryRoute.findMany({
      where: {
        driverUserId: { in: [...driverIds] },
        startedAt: { gte: since },
        status: { in: ['IN_PROGRESS', 'COMPLETED'] },
      },
      include: { stops: { include: { shipments: true } } },
    });
    return new Map(
      driverIds.map((id) => [
        id,
        {
          periodDays: RoutesService.STATS_DAYS,
          ...driverStats(
            routes
              .filter((r) => r.driverUserId === id)
              .map((r) => ({
                minuteOf: (at: Date) => minuteOn(r.dispatchDate, at),
                windowStart: r.windowStartMinute,
                windowEnd: r.windowEndMinute,
                startedAt: r.startedAt,
                completedAt: r.completedAt,
                stops: r.stops.map((s) => {
                  const w = stopWindow(r, s);
                  return {
                    status: s.status,
                    arrivedAt: s.arrivedAt,
                    completedAt: s.completedAt,
                    windowStart: w.windowStart,
                    windowEnd: w.windowEnd,
                  };
                }),
              })),
          ),
        },
      ]),
    );
  }

  // ── Moving customers between drivers and the map line (ADR 027) ─────────────

  /** Re-orders a planned route for the least driving and refreshes its estimates. */
  private async reorderBest(tx: TDb, routeId: string) {
    const route = await tx.deliveryRoute.findUniqueOrThrow({
      where: { id: routeId },
      include: routeWithStops,
    });
    if (route.stops.length === 0) return;
    const matrix = await this.map.matrix([pointOf(route.kitchen), ...route.stops.map(pointOf)]);
    const order = orderStops(
      route.stops.map((s) => stopWindow(route, s)),
      matrix,
    );
    await this.estimate(
      tx,
      routeId,
      order.map((i) => route.stops[i]!.id),
    );
  }

  /**
   * Moves one stop (all boxes at that address) to another planned route of the same kitchen
   * and date — "this customer goes with that driver". Both routes are re-ordered for the
   * shortest drive; a route left without stops is cancelled. Refused once the boxes are
   * loaded or when the other vehicle has no room.
   */
  async moveStop(stopId: string, toRouteId: string, actorId: string, req: Request) {
    const stop = await this.prisma.deliveryStop.findUnique({
      where: { id: stopId },
      include: { shipments: true },
    });
    const target = await this.prisma.deliveryRoute.findUnique({ where: { id: toRouteId } });
    if (!stop || !target) throw notFound();
    const fromId = stop.routeId;
    if (fromId === toRouteId) return this.list(target.kitchenId, fromDbDate(target.dispatchDate));
    await this.prisma.$transaction(async (tx) => {
      // Lock both routes in a fixed order so two moves cannot deadlock.
      const locked = new Map<string, Awaited<ReturnType<RoutesService['lockPlanned']>>>();
      for (const id of [fromId, toRouteId].sort()) locked.set(id, await this.lockPlanned(tx, id));
      const from = locked.get(fromId)!;
      const to = locked.get(toRouteId)!;
      if (
        to.kitchenId !== from.kitchenId ||
        to.dispatchDate.getTime() !== from.dispatchDate.getTime()
      ) {
        throw blocked('Stajalište se može prebaciti samo na rutu iste kuhinje i istog dana.');
      }
      const boxIds = stop.shipments.map((b) => b.id);
      if (await tx.deliveryScan.count({ where: { routeId: fromId, shipmentId: { in: boxIds } } })) {
        throw conflict('Kutije sa ove adrese su već utovarene; prebacivanje nije moguće.');
      }
      const toVehicle = to.vehicleId
        ? await tx.vehicle.findUnique({ where: { id: to.vehicleId } })
        : null;
      const toBoxes = to.stops.reduce((n, s) => n + s.shipments.length, 0) + boxIds.length;
      if (toVehicle && toBoxes > toVehicle.capacityParcels) {
        throw blocked(
          `Vozilo te rute prima ${toVehicle.capacityParcels} kutija, a bilo bi ${toBoxes}.`,
        );
      }
      await tx.deliveryStop.update({
        where: { id: stopId },
        data: { routeId: toRouteId, sequence: to.stops.length + 1 },
      });
      await tx.deliveryRoute.update({
        where: { id: toRouteId },
        data: {
          windowStartMinute: Math.min(
            to.windowStartMinute,
            ...stop.shipments.map((b) => b.windowStartMinute),
          ),
          windowEndMinute: Math.max(
            to.windowEndMinute,
            ...stop.shipments.map((b) => b.windowEndMinute),
          ),
        },
      });
      await this.reorderBest(tx, toRouteId);
      const left = from.stops.filter((s) => s.id !== stopId);
      if (left.length === 0) {
        await tx.deliveryRoute.update({
          where: { id: fromId },
          data: { status: 'CANCELLED', version: { increment: 1 } },
        });
      } else {
        const boxes = left.flatMap((s) => s.shipments);
        await tx.deliveryRoute.update({
          where: { id: fromId },
          data: {
            windowStartMinute: Math.min(...boxes.map((b) => b.windowStartMinute)),
            windowEndMinute: Math.max(...boxes.map((b) => b.windowEndMinute)),
          },
        });
        await this.reorderBest(tx, fromId);
      }
      await this.audit.record(
        {
          action: 'delivery.move_stop',
          entityType: 'DeliveryStop',
          entityId: stopId,
          actorUserId: actorId,
          before: { routeId: fromId, driverUserId: from.driverUserId },
          after: {
            routeId: toRouteId,
            driverUserId: to.driverUserId,
            emptiedRouteCancelled: left.length === 0,
          },
          request: req,
        },
        tx,
      );
    }, TX);
    return this.list(target.kitchenId, fromDbDate(target.dispatchDate));
  }

  /** The line to draw: kitchen, then the stops in their order (`driverId` = own routes only). */
  async path(routeId: string, driverId?: string) {
    const route = await this.prisma.deliveryRoute.findUnique({
      where: { id: routeId },
      include: { kitchen: true, stops: { orderBy: { sequence: 'asc' } } },
    });
    if (!route || (driverId && route.driverUserId !== driverId)) throw notFound();
    return this.map.path([pointOf(route.kitchen), ...route.stops.map(pointOf)]);
  }

  async upsertDriver(
    kitchenId: string,
    userId: string,
    dto: UpsertDriverDto,
    actorId: string,
    req: Request,
  ) {
    const cityId = await this.cityOf(kitchenId);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: true } } },
    });
    if (!user || !user.roles.some((r) => r.role.code === 'DRIVER')) throw notFound();
    await this.prisma.driverProfile.upsert({
      where: { userId },
      create: {
        userId,
        cityId,
        isActive: dto.isActive,
        defaultVehicleId: dto.defaultVehicleId ?? null,
      },
      update: { isActive: dto.isActive, defaultVehicleId: dto.defaultVehicleId ?? null },
    });
    await this.audit.record({
      action: 'driver.update',
      entityType: 'User',
      entityId: userId,
      actorUserId: actorId,
      after: dto,
      request: req,
    });
    return this.drivers(kitchenId);
  }

  /** Dispatch date of a route (for callers that only hold the id). */
  async routeDate(id: string) {
    const r = await this.prisma.deliveryRoute.findUnique({ where: { id } });
    if (!r) throw notFound();
    return fromDbDate(r.dispatchDate);
  }
}
