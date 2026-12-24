import { type INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { localTimeToInstant, type TLocalDate } from '../src/common/time/local-date.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { RoutesService } from '../src/modules/delivery/routes.service.js';
import { NotificationsService } from '../src/modules/privacy/notifications.service.js';
import { createTestApp } from './helpers.js';
import { opsHelpers, type TStaff } from './ops-helpers.js';

/**
 * Phase 8 routing (ADR 015): overlapping windows share one van in window order, live ETAs
 * follow the courier, late stops raise an alert, customers see an arrival range and get one
 * "on the way" e-mail, and the remaining stops can be re-optimised from where the courier is.
 */
let app: INestApplication;
let prisma: PrismaService;
let kitchenId: string;
const ops = opsHelpers(() => app);
let dispatcher: TStaff & { userId: string };
let admin: TStaff & { userId: string };
let vanId: string;

type TStop = {
  id: string;
  sequence: number;
  status: string;
  windowLabel: string;
  windowBreach: boolean;
  etaAt: string | null;
  liveEtaAt: string | null;
  liveLate: boolean;
  shipments: { id: string; orderNumber: string; unitCodes: string[]; codAmount: string }[];
};
type TRoute = {
  id: string;
  status: string;
  windowLabel: string;
  mapProvider: string;
  liveLateCount: number;
  etaUpdatedAt: string | null;
  liveEtaSource: string | null;
  projectedEndAt: string | null;
  stops: TStop[];
};

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  kitchenId = await ops.kitchenId();
  admin = await ops.staff(['SUPER_ADMIN']);
  dispatcher = await ops.staff(['DISPATCHER']);
  vanId = (await prisma.vehicle.findUniqueOrThrow({ where: { code: 'KG-HL-01' } })).id;
});
afterAll(async () => app?.close());

/** Activated lunch customer in a given DAILY window, at an address moved by `dLat`. */
const customerIn = async (windowStart: number, dLat: number) => {
  const a = await ops.activated();
  const sub = await prisma.subscription.findUniqueOrThrow({ where: { id: a.subscriptionId } });
  const [periodId, windowId] = Object.entries(sub.windows as Record<string, string>)[0]!;
  const current = await prisma.deliveryWindowTemplate.findUniqueOrThrow({
    where: { id: windowId },
  });
  if (current.startMinute !== windowStart) {
    const wanted = await prisma.deliveryWindowTemplate.findFirstOrThrow({
      where: { deliveryPeriodId: periodId, startMinute: windowStart, dayOffset: -1 },
    });
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { windows: { [periodId]: wanted.id } },
    });
  }
  const address = await prisma.customerAddress.findUniqueOrThrow({ where: { id: sub.addressId } });
  await prisma.customerAddress.update({
    where: { id: address.id },
    data: { lat: Number(address.lat) + dLat, street: `Rutna ${dLat}` },
  });
  return a;
};

describe('window-aware routing and live ETAs', { timeout: 30_000 }, () => {
  it('shares a van across overlapping windows and keeps everyone informed on the road', async () => {
    const early = await customerIn(18 * 60, 0.004); // 18:00–20:00, ~0.5 km
    const late = await customerIn(19 * 60, 0.001); // 19:00–21:00, nearer the kitchen
    const third = await customerIn(18 * 60, 0.012); // 18:00–20:00, ~1.4 km
    const date = await ops.freshDate(2);
    let dispatch: TLocalDate | null = null;
    for (const c of [early, late, third]) {
      const moved = await ops.moveDay(c.subscriptionId, date, 0);
      dispatch = moved.dispatch;
    }
    await ops.produceAndPack(admin, dispatch!);
    await dispatcher.post('/v1/admin/shipments/plan', { kitchenId, date: dispatch }).expect(200);
    const routes = (
      await dispatcher
        .post('/v1/admin/routes/plan', {
          kitchenId,
          date: dispatch,
          maxStops: 20,
          combineWindows: true,
        })
        .expect(200)
    ).body as TRoute[];
    // One van for both windows, labelled with the combined window.
    expect(routes).toHaveLength(1);
    const planned = routes[0]!;
    expect(planned.windowLabel).toBe('18:00–21:00');
    expect(planned.mapProvider).toBe('development-haversine');
    expect(planned.stops).toHaveLength(3);
    // Every stop is planned inside its own window (no van idles, nobody is late).
    expect(planned.stops.map((s) => s.windowLabel).sort()).toEqual([
      '18:00–20:00',
      '18:00–20:00',
      '19:00–21:00',
    ]);
    expect(planned.stops.some((s) => s.windowBreach)).toBe(false);
    expect(planned.stops.every((s) => s.liveEtaAt === null)).toBe(true);

    // Re-optimising before departure keeps a valid order (and is audited).
    const re = (await dispatcher.post(`/v1/admin/routes/${planned.id}/reoptimize`).expect(200))
      .body as { changed: boolean; route: TRoute };
    expect(re.route.stops.map((s) => s.id).sort()).toEqual(planned.stops.map((s) => s.id).sort());

    const driver = await ops.staff(['DRIVER']);
    await admin
      .put(`/v1/admin/kitchens/${kitchenId}/drivers/${driver.userId}`, { isActive: true })
      .expect(200);
    const assigned = (
      await dispatcher
        .post(`/v1/admin/routes/${planned.id}/assign`, {
          driverUserId: driver.userId,
          vehicleId: vanId,
        })
        .expect(200)
    ).body as TRoute;
    for (const stop of assigned.stops) {
      for (const s of stop.shipments) {
        for (const code of s.unitCodes) {
          await driver.post(`/v1/driver/routes/${planned.id}/pickup`, { code }).expect(200);
        }
      }
    }
    // Another driver can neither see nor re-optimise this route.
    const other = await ops.staff(['DRIVER']);
    await other.post(`/v1/driver/routes/${planned.id}/reoptimize`).expect(404);

    ops.setClock(dispatch!, 18 * 60 + 20);
    const started = (
      await driver
        .post(`/v1/driver/routes/${planned.id}/start`, { temperatureC: '3.5' })
        .expect(200)
    ).body as TRoute;
    expect(started.etaUpdatedAt).not.toBeNull();
    expect(started.liveEtaSource).toBe('development-haversine');
    expect(started.stops.every((s) => s.liveEtaAt !== null)).toBe(true);
    // Planned estimates stay as the plan.
    expect(started.stops.map((s) => s.etaAt)).toEqual(assigned.stops.map((s) => s.etaAt));
    const firstLive = new Date(started.stops[0]!.liveEtaAt!).getTime();
    expect(firstLive).toBeGreaterThanOrEqual(localTimeToInstant(dispatch!, 18 * 60 + 20).getTime());

    // Each customer: an arrival range and how many deliveries come first; one e-mail each.
    const before: number[] = [];
    for (const c of [early, late, third]) {
      const user = await prisma.subscription.findUniqueOrThrow({
        where: { id: c.subscriptionId },
        include: { user: true },
      });
      const mine = (await c.c.get('/v1/me/deliveries').expect(200)).body as {
        deliveryDate: string;
        status: string;
        etaRange: string | null;
        stopsBefore: number | null;
      }[];
      const today = mine.find((d) => d.deliveryDate === dispatch)!;
      expect(today.status).toBe('OUT_FOR_DELIVERY');
      expect(today.etaRange).toMatch(/^\d\d:\d\d–\d\d:\d\d$/);
      before.push(today.stopsBefore!);
      const mails = await prisma.emailOutbox.count({
        where: { toEmail: user.user.email, template: 'delivery_on_the_way' },
      });
      expect(mails).toBe(1);
    }
    expect(before.sort()).toEqual([0, 1, 2]);
    // Sending again never repeats the e-mail.
    expect(await app.get(NotificationsService).deliveryOnTheWay(planned.id)).toBe(0);

    // First stop done; the rest are re-estimated from there.
    ops.setClock(dispatch!, 18 * 60 + 40);
    const firstStop = started.stops[0]!;
    await driver.post(`/v1/driver/stops/${firstStop.id}/arrive`).expect(200);
    for (const s of firstStop.shipments) {
      if (Number(s.codAmount) > 0) {
        await driver
          .post(`/v1/driver/stops/${firstStop.id}/cod-collect`, {
            shipmentId: s.id,
            amount: s.codAmount,
          })
          .expect(200);
      }
    }
    const afterFirst = (await driver.post(`/v1/driver/stops/${firstStop.id}/deliver`).expect(200))
      .body as TRoute;
    const next = afterFirst.stops.find((s) => s.status === 'PENDING')!;
    expect(new Date(next.liveEtaAt!).getTime()).toBeGreaterThanOrEqual(
      localTimeToInstant(dispatch!, 18 * 60 + 40).getTime(),
    );

    // The driver re-optimises what is left: the finished stop keeps its place.
    const reLive = (await driver.post(`/v1/driver/routes/${planned.id}/reoptimize`).expect(200))
      .body as { route: TRoute; after: string[] };
    expect(reLive.after[0]).toBe(firstStop.id);
    expect(reLive.route.stops[0]!.status).toBe('COMPLETED');

    // The courier is stuck: at 21:30 every remaining stop is late → alert and flags.
    ops.setClock(dispatch!, 21 * 60 + 30);
    expect(await app.get(RoutesService).refreshRunning()).toBeGreaterThanOrEqual(1);
    const lateRoute = (await dispatcher.get(`/v1/admin/routes/${planned.id}`).expect(200))
      .body as TRoute;
    expect(lateRoute.liveLateCount).toBe(2);
    expect(lateRoute.stops.filter((s) => s.status === 'PENDING').every((s) => s.liveLate)).toBe(
      true,
    );
    expect(new Date(lateRoute.projectedEndAt!).getTime()).toBeGreaterThan(
      localTimeToInstant(dispatch!, 21 * 60 + 30).getTime(),
    );
    const alerts = (await admin.get('/v1/admin/alerts').expect(200)).body as {
      key: string;
      count: number;
    }[];
    expect(alerts.find((a) => a.key === 'late-routes')!.count).toBeGreaterThanOrEqual(1);
    const audit = await prisma.auditLog.count({
      where: { entityId: planned.id, action: 'delivery.reoptimize_route' },
    });
    expect(audit).toBe(2);
  });
});

describe('splitting customers between drivers (ADR 027)', { timeout: 30_000 }, () => {
  it('gives each driver one neighbourhood, moves a customer between drivers and draws the line', async () => {
    const north = [await customerIn(18 * 60, 0.02), await customerIn(18 * 60, 0.021)];
    const south = [await customerIn(18 * 60, -0.02), await customerIn(18 * 60, -0.021)];
    const date = await ops.freshDate(2);
    let dispatch: TLocalDate | null = null;
    for (const c of [...north, ...south]) {
      dispatch = (await ops.moveDay(c.subscriptionId, date, 0)).dispatch;
    }
    await ops.produceAndPack(admin, dispatch!);
    await dispatcher.post('/v1/admin/shipments/plan', { kitchenId, date: dispatch }).expect(200);
    const d1 = await ops.staff(['DRIVER']);
    const d2 = await ops.staff(['DRIVER']);
    for (const d of [d1, d2]) {
      await admin
        .put(`/v1/admin/kitchens/${kitchenId}/drivers/${d.userId}`, { isActive: true })
        .expect(200);
    }
    const inactive = await ops.staff(['DRIVER']);
    await dispatcher
      .post('/v1/admin/routes/plan', {
        kitchenId,
        date: dispatch,
        maxStops: 20,
        driverUserIds: [inactive.userId],
      })
      .expect(422);
    // A driver of another city is neither offered nor accepted for this kitchen.
    const suffix = Date.now().toString(36).slice(-6);
    const elsewhere = await prisma.city.create({
      data: {
        name: `Drugi grad ${suffix}`,
        slug: `drugi-${suffix}`,
        code: `D${suffix.slice(-5)}`,
        centerLat: '44.0',
        centerLng: '20.0',
      },
    });
    const away = await ops.staff(['DRIVER']);
    await prisma.driverProfile.create({
      data: { userId: away.userId, cityId: elsewhere.id, isActive: true },
    });
    await dispatcher
      .post('/v1/admin/routes/plan', {
        kitchenId,
        date: dispatch,
        maxStops: 20,
        driverUserIds: [away.userId],
      })
      .expect(422);
    const offered = (await dispatcher.get(`/v1/admin/kitchens/${kitchenId}/drivers`).expect(200))
      .body as { userId: string }[];
    expect(offered.some((d) => d.userId === away.userId)).toBe(false);

    const planned = (
      await dispatcher
        .post('/v1/admin/routes/plan', {
          kitchenId,
          date: dispatch,
          maxStops: 20,
          driverUserIds: [d1.userId, d2.userId],
        })
        .expect(200)
    ).body as (TRoute & { driverUserId: string | null; navigationUrl: string | null })[];
    const mine = planned.filter((r) => [d1.userId, d2.userId].includes(r.driverUserId ?? ''));
    expect(mine).toHaveLength(2);
    expect(new Set(mine.map((r) => r.driverUserId)).size).toBe(2);
    // Each driver gets one side of town: all their stops north, or all south, of the kitchen.
    const kitchen = await prisma.kitchen.findUniqueOrThrow({ where: { id: kitchenId } });
    for (const r of mine) {
      expect(r.stops).toHaveLength(2);
      const sides = new Set(
        r.stops.map((s) => Number((s as unknown as { lat: string }).lat) > Number(kitchen.lat)),
      );
      expect(sides.size).toBe(1);
      expect(r.navigationUrl).toContain('waypoints=');
    }

    // The driver sees their own route and, for the map, the kitchen where boxes are picked up.
    const today = (await d1.get(`/v1/driver/today?date=${dispatch}`).expect(200)).body as {
      routes: { driverUserId: string }[];
      home: { label: string; lat: number; lng: number } | null;
    };
    expect(today.routes).toHaveLength(1);
    expect(today.home).toMatchObject({ label: kitchen.name, lat: Number(kitchen.lat) });

    // The dispatcher moves one customer to the other driver: 3 + 1, both re-ordered.
    const [a, b] = mine as [(typeof mine)[number], (typeof mine)[number]];
    const moved = (
      await dispatcher
        .post(`/v1/admin/delivery-stops/${a.stops[0]!.id}/move`, { toRouteId: b.id })
        .expect(200)
    ).body as (TRoute & { id: string })[];
    const afterB = moved.find((r) => r.id === b.id)!;
    const afterA = moved.find((r) => r.id === a.id)!;
    expect(afterB.stops).toHaveLength(3);
    expect(afterA.stops).toHaveLength(1);
    expect(afterB.stops.map((s) => s.sequence)).toEqual([1, 2, 3]);
    // Moving the last stop empties the route, which is cancelled.
    const emptied = (
      await dispatcher
        .post(`/v1/admin/delivery-stops/${afterA.stops[0]!.id}/move`, { toRouteId: b.id })
        .expect(200)
    ).body as { id: string }[];
    expect(emptied.some((r) => r.id === a.id)).toBe(false);
    expect((await prisma.deliveryRoute.findUniqueOrThrow({ where: { id: a.id } })).status).toBe(
      'CANCELLED',
    );

    // The map line: kitchen and every stop, straight lines without OSRM.
    const path = (await dispatcher.get(`/v1/admin/routes/${b.id}/path`).expect(200)).body;
    expect(path).toMatchObject({ roadNetwork: false, source: 'development-haversine' });
    expect(path.points).toHaveLength(5);
    // The other driver no longer has this customer's route; drivers see stats.
    const drivers = (await dispatcher.get(`/v1/admin/kitchens/${kitchenId}/drivers`).expect(200))
      .body as { userId: string; stats: { periodDays: number; deliveries: number } }[];
    expect(drivers.find((d) => d.userId === d1.userId)?.stats).toMatchObject({
      periodDays: 30,
      deliveries: 0,
    });
  });
});
