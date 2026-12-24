import { type INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, type TLocalDate } from '../src/common/time/local-date.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './helpers.js';
import { opsHelpers, type TStaff } from './ops-helpers.js';

/**
 * Phase 6 exit check: a full order from authorized cash on delivery through safe packing and
 * real delivery events closes correctly and is reflected in reports. Days are moved to fresh
 * far-future dates (see ops-helpers) and the application clock follows the dispatch day.
 */
let app: INestApplication;
let prisma: PrismaService;
let kitchenId: string;
const ops = opsHelpers(() => app);
let admin: TStaff & { userId: string };
let dispatcher: TStaff & { userId: string };
let finance: TStaff & { userId: string };
let vanId: string;

type TRoute = {
  id: string;
  status: string;
  stops: {
    id: string;
    status: string;
    windowBreach: boolean;
    shipments: {
      id: string;
      orderNumber: string;
      unitCodes: string[];
      codAmount: string;
      status: string;
    }[];
  }[];
};

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  kitchenId = await ops.kitchenId();
  admin = await ops.staff(['SUPER_ADMIN']);
  dispatcher = await ops.staff(['DISPATCHER']);
  finance = await ops.staff(['FINANCE']);
  vanId = (await prisma.vehicle.findUniqueOrThrow({ where: { code: 'KG-HL-01' } })).id;
});
afterAll(async () => app?.close());

/** A driver with an active profile (activated by an administrator). */
const newDriver = async () => {
  const d = await ops.staff(['DRIVER']);
  await admin
    .put(`/v1/admin/kitchens/${kitchenId}/drivers/${d.userId}`, { isActive: true })
    .expect(200);
  return d;
};

/** Dispatcher: boxes for the date, one route, driver and van assigned. */
const routeFor = async (dispatch: TLocalDate, driverId: string): Promise<TRoute> => {
  const shipments = (
    await dispatcher.post('/v1/admin/shipments/plan', { kitchenId, date: dispatch }).expect(200)
  ).body;
  // Every box is verified at packing; none is still waiting for it.
  expect(shipments.some((s: { status: string }) => s.status === 'PLANNED')).toBe(false);
  const routes = (
    await dispatcher
      .post('/v1/admin/routes/plan', { kitchenId, date: dispatch, maxStops: 20 })
      .expect(200)
  ).body as TRoute[];
  const route = routes.find((r) => r.status === 'PLANNED' && r.stops.length > 0)!;
  return (
    await dispatcher
      .post(`/v1/admin/routes/${route.id}/assign`, { driverUserId: driverId, vehicleId: vanId })
      .expect(200)
  ).body;
};

/** Driver: scan every unit, start with a chilled van. */
const loadAndStart = async (driver: TStaff, route: TRoute) => {
  for (const stop of route.stops) {
    for (const s of stop.shipments) {
      for (const code of s.unitCodes) {
        await driver.post(`/v1/driver/routes/${route.id}/pickup`, { code }).expect(200);
      }
    }
  }
  return (
    await driver.post(`/v1/driver/routes/${route.id}/start`, { temperatureC: '3.5' }).expect(200)
  ).body as TRoute;
};

describe('dispatch, driver and cash on delivery', { timeout: 30_000 }, () => {
  it('takes one COD order from payment to closed subscription, settled cash and reports', async () => {
    const a = await ops.activated();
    const driver = await newDriver();
    const order = await prisma.order.findUniqueOrThrow({ where: { id: a.orderId } });
    expect(order.paymentStatus).toBe('COD_PENDING');
    const first = await ops.freshDate(5);

    const dispatches: TLocalDate[] = [];
    for (let i = 0; i < 5; i += 1) {
      // Always the earliest remaining scheduled day (moved days are LOCKED, then delivered).
      const { dispatch, window } = await ops.moveDay(a.subscriptionId, addDays(first, i), 0);
      dispatches.push(dispatch);
      await ops.produceAndPack(admin, dispatch);
      const route = await routeFor(dispatch, driver.userId);
      expect(route.stops).toHaveLength(1);
      const box = route.stops[0]!.shipments[0]!;
      // The whole order is collected once, with the first box only.
      expect(box.codAmount).toBe(i === 0 ? Number(order.totalAmount).toFixed(2) : '0.00');
      await loadAndStart(driver, route);
      ops.setClock(dispatch, window.startMinute + 30);
      const stopId = route.stops[0]!.id;
      await driver.post(`/v1/driver/stops/${stopId}/arrive`).expect(200);
      if (i === 0) {
        const refused = await driver.post(`/v1/driver/stops/${stopId}/deliver`).expect(422);
        expect(refused.body.code).toBe('COD_REQUIRED');
        await driver
          .post(`/v1/driver/stops/${stopId}/cod-collect`, { shipmentId: box.id, amount: '1.00' })
          .expect(422);
        await driver
          .post(`/v1/driver/stops/${stopId}/cod-collect`, {
            shipmentId: box.id,
            amount: box.codAmount,
          })
          .expect(200);
      }
      const done = (await driver.post(`/v1/driver/stops/${stopId}/deliver`).expect(200)).body;
      expect(done.status).toBe('COMPLETED');
      expect(done.stops[0].shipments[0].status).toBe('DELIVERED');
    }

    // The order is paid in cash exactly once and the subscription is closed.
    const closed = await prisma.order.findUniqueOrThrow({
      where: { id: a.orderId },
      include: { ledgerEntries: true, events: true, subscription: true },
    });
    expect(closed.paymentStatus).toBe('COD_COLLECTED');
    expect(closed.ledgerEntries.filter((l) => l.type === 'COD_COLLECTION')).toHaveLength(1);
    expect(Number(closed.ledgerEntries[0]!.amount)).toBe(Number(order.totalAmount));
    expect(closed.subscription!.status).toBe('COMPLETED');
    expect(closed.events.filter((e) => e.type === 'DELIVERED')).toHaveLength(5);
    expect(closed.events.some((e) => e.type === 'SUBSCRIPTION_COMPLETED')).toBe(true);
    expect(
      await prisma.packageUnit.count({ where: { userId: closed.userId, status: 'DELIVERED' } }),
    ).toBe(15); // 5 days × 3 meals

    // Customer sees delivered boxes (clock is on the last dispatch day).
    const mine = (await a.c.get('/v1/me/deliveries').expect(200)).body;
    expect(mine.filter((d: { status: string }) => d.status === 'DELIVERED').length).toBeGreaterThan(
      0,
    );
    expect(mine.every((d: { codDue: string | null }) => d.codDue === null)).toBe(true);

    // Cash: the driver hands over 100 RSD less; finance reconciles with a note and it locks.
    ops.setClock(dispatches[0]!, 22 * 60);
    const shift = (await driver.get(`/v1/driver/cash-shift?date=${dispatches[0]}`).expect(200))
      .body;
    expect(shift.expectedAmount).toBe(Number(order.totalAmount).toFixed(2));
    const counted = (Number(order.totalAmount) - 100).toFixed(2);
    await driver
      .post('/v1/driver/cash-shift/submit', { countedAmount: counted, date: dispatches[0] })
      .expect(200);
    await driver
      .post('/v1/driver/cash-shift/submit', { countedAmount: counted, date: dispatches[0] })
      .expect(409);
    const list = (
      await finance
        .get(`/v1/admin/kitchens/${kitchenId}/cash-settlements?date=${dispatches[0]}`)
        .expect(200)
    ).body;
    const mineShift = list.find((s: { driverUserId: string }) => s.driverUserId === driver.userId);
    expect(mineShift.status).toBe('SUBMITTED');
    await finance
      .post(`/v1/admin/cash-settlements/${mineShift.id}/reconcile`, { countedAmount: counted })
      .expect(422);
    const reconciled = (
      await finance
        .post(`/v1/admin/cash-settlements/${mineShift.id}/reconcile`, {
          countedAmount: counted,
          note: 'Vozač vratio kusur iz svoje kase; razlika se nadoknađuje sutra.',
        })
        .expect(200)
    ).body;
    expect(reconciled).toMatchObject({ status: 'RECONCILED', discrepancy: '-100.00' });
    await expect(
      prisma.driverCashShift.update({ where: { id: mineShift.id }, data: { countedAmount: '0' } }),
    ).rejects.toThrow();
    await dispatcher
      .post(`/v1/admin/cash-settlements/${mineShift.id}/reconcile`, { countedAmount: counted })
      .expect(403);

    // Reports count meals, boxes and stops separately and show the cash.
    const report = (
      await dispatcher
        .get(
          `/v1/admin/kitchens/${kitchenId}/reports/operations?from=${dispatches[0]}&to=${dispatches[4]}`,
        )
        .expect(200)
    ).body;
    const days = report.days.filter((d: { boxes: number }) => d.boxes > 0);
    expect(days).toHaveLength(5);
    expect(days.reduce((n: number, d: { delivered: number }) => n + d.delivered, 0)).toBe(5);
    expect(days.reduce((n: number, d: { onTime: number }) => n + d.onTime, 0)).toBe(5);
    expect(days[0]).toMatchObject({
      boxes: 1,
      stops: 1,
      routes: 1,
      couriers: 1,
      codExpected: Number(order.totalAmount).toFixed(2),
      codCollected: Number(order.totalAmount).toFixed(2),
      codOutstanding: '0.00',
    });
  });

  it('shares a stop, refuses wrong boxes, warm vans and unpaid handovers, and reattempts safely', async () => {
    const b = await ops.activated();
    const c = await ops.activated();
    const e = await ops.activated();
    // Customer E lives elsewhere: a second stop.
    const subE = await prisma.subscription.findUniqueOrThrow({ where: { id: e.subscriptionId } });
    await prisma.customerAddress.update({
      where: { id: subE.addressId },
      data: { street: 'Druga', houseNumber: '9', lat: '44.0160', lng: '20.9190' },
    });
    const driver = await newDriver();
    const other = await newDriver();
    const date = await ops.freshDate();
    const { dispatch, window } = await ops.moveDay(b.subscriptionId, date);
    await ops.moveDay(c.subscriptionId, date);
    await ops.moveDay(e.subscriptionId, date);

    // Nothing leaves before packing verification.
    const early = (
      await dispatcher.post('/v1/admin/shipments/plan', { kitchenId, date: dispatch }).expect(200)
    ).body;
    expect(early.map((s: { status: string }) => s.status)).toEqual([
      'PLANNED',
      'PLANNED',
      'PLANNED',
    ]);
    await ops.produceAndPack(admin, dispatch);

    // Dispatcher cannot assign an inactive driver or a van without refrigeration.
    const inactive = await ops.staff(['DRIVER']);
    const warmVan = await admin
      .post(`/v1/admin/kitchens/${kitchenId}/vehicles`, {
        code: `T-${Date.now().toString(36).toUpperCase()}`,
        name: 'Test bez hlađenja',
        capacityParcels: 50,
        refrigerated: false,
      })
      .expect(201);
    const vanWarm = warmVan.body.find(
      (v: { refrigerated: boolean; name: string }) =>
        v.name === 'Test bez hlađenja' && !v.refrigerated,
    );
    const planned = (
      await dispatcher
        .post('/v1/admin/routes/plan', { kitchenId, date: dispatch, maxStops: 20 })
        .expect(200)
    ).body as TRoute[];
    const route0 = planned.find((r) => r.stops.length > 0)!;
    // Two customers at one building share a stop; the third has its own.
    expect(route0.stops).toHaveLength(2);
    expect(route0.stops.map((s) => s.shipments.length).sort()).toEqual([1, 2]);
    expect(
      (
        await dispatcher
          .post(`/v1/admin/routes/${route0.id}/assign`, {
            driverUserId: inactive.userId,
            vehicleId: vanId,
          })
          .expect(422)
      ).body.code,
    ).toBe('DELIVERY_BLOCKED');
    await dispatcher
      .post(`/v1/admin/routes/${route0.id}/assign`, {
        driverUserId: driver.userId,
        vehicleId: vanWarm.id,
      })
      .expect(422);
    // Manual reorder recomputes estimates.
    const reordered = (
      await dispatcher
        .put(`/v1/admin/routes/${route0.id}/stops`, {
          stopIds: [...route0.stops].reverse().map((s) => s.id),
        })
        .expect(200)
    ).body as TRoute;
    expect(reordered.stops[0]!.id).toBe(route0.stops[1]!.id);
    const route = (
      await dispatcher
        .post(`/v1/admin/routes/${route0.id}/assign`, {
          driverUserId: driver.userId,
          vehicleId: vanId,
        })
        .expect(200)
    ).body as TRoute;

    // Only the assigned driver; only this route's meals; all boxes before leaving; cold van.
    await other.get(`/v1/driver/routes/${route.id}`).expect(403);
    await other.post(`/v1/driver/routes/${route.id}/start`, { temperatureC: '3.0' }).expect(403);
    await driver.post(`/v1/driver/routes/${route.id}/pickup`, { code: 'U00000000' }).expect(422);
    expect(
      (
        await driver
          .post(`/v1/driver/routes/${route.id}/start`, { temperatureC: '3.0' })
          .expect(422)
      ).body.code,
    ).toBe('DELIVERY_BLOCKED');
    for (const stop of route.stops) {
      for (const s of stop.shipments) {
        for (const code of s.unitCodes) {
          await driver.post(`/v1/driver/routes/${route.id}/pickup`, { code }).expect(200);
        }
      }
    }
    await driver.post(`/v1/driver/routes/${route.id}/start`, { temperatureC: '9.0' }).expect(422);
    expect(
      await prisma.deliveryTemperatureRecord.count({
        where: { routeId: route.id, withinLimit: false },
      }),
    ).toBe(1);
    await driver.post(`/v1/driver/routes/${route.id}/start`, { temperatureC: '3.0' }).expect(200);
    ops.setClock(dispatch, window.startMinute + 20);

    const orderC = await prisma.order.findUniqueOrThrow({ where: { id: c.orderId } });
    const shared = route.stops.find((s) => s.shipments.length === 2)!;
    const single = route.stops.find((s) => s.shipments.length === 1)!;
    // Shared stop: B pays and C refuses → the whole stop is failed (no partial handover).
    const boxB = shared.shipments.find((s) => s.orderNumber !== orderC.number)!;
    await driver
      .post(`/v1/driver/stops/${shared.id}/cod-collect`, {
        shipmentId: boxB.id,
        amount: boxB.codAmount,
      })
      .expect(200);
    await driver.post(`/v1/driver/stops/${shared.id}/deliver`).expect(422);
    await driver
      .post(`/v1/driver/stops/${shared.id}/fail`, {
        type: 'PAYMENT_REFUSED',
        note: 'Kupac C nije imao gotovinu',
      })
      .expect(200);
    // E: delivered with cash.
    const boxE = single.shipments[0]!;
    await driver
      .post(`/v1/driver/stops/${single.id}/cod-collect`, {
        shipmentId: boxE.id,
        amount: boxE.codAmount,
      })
      .expect(200);
    const after = (await driver.post(`/v1/driver/stops/${single.id}/deliver`).expect(200)).body;
    expect(after.status).toBe('COMPLETED');

    // Refused payment never marks the order paid; B paid but did not get the food.
    expect((await prisma.order.findUniqueOrThrow({ where: { id: c.orderId } })).paymentStatus).toBe(
      'COD_PENDING',
    );
    expect((await prisma.order.findUniqueOrThrow({ where: { id: b.orderId } })).paymentStatus).toBe(
      'COD_COLLECTED',
    );

    // Dispatcher reattempts both returned boxes the same evening (within use-by).
    const exceptions = (
      await dispatcher
        .get(`/v1/admin/kitchens/${kitchenId}/delivery-exceptions?status=OPEN`)
        .expect(200)
    ).body.filter((x: { dispatchDate: string }) => x.dispatchDate === dispatch);
    expect(exceptions).toHaveLength(2);
    expect(exceptions.every((x: { canReattempt: boolean }) => x.canReattempt)).toBe(true);
    for (const x of exceptions) {
      await dispatcher
        .post(`/v1/admin/delivery-exceptions/${x.id}/resolve`, {
          resolution: 'REATTEMPT',
          note: 'Kupci potvrdili telefonom; nova tura u istom terminu.',
        })
        .expect(200);
    }
    const second = await routeFor(dispatch, driver.userId);
    expect(second.stops).toHaveLength(1);
    // B already paid: nothing to collect again; C still owes.
    const boxes = second.stops[0]!.shipments;
    expect(boxes.find((s) => s.orderNumber === orderC.number)!.codAmount).toBe(
      Number(orderC.totalAmount).toFixed(2),
    );
    await loadAndStart(driver, second);
    const boxC = boxes.find((s) => s.orderNumber === orderC.number)!;
    await driver
      .post(`/v1/driver/stops/${second.stops[0]!.id}/cod-collect`, {
        shipmentId: boxC.id,
        amount: boxC.codAmount,
      })
      .expect(200);
    await driver.post(`/v1/driver/stops/${second.stops[0]!.id}/deliver`).expect(200);

    // Report rows are dates: boxes leave on the dispatch date, meals count on the eating date.
    const days = (
      await dispatcher
        .get(`/v1/admin/kitchens/${kitchenId}/reports/operations?from=${dispatch}&to=${date}`)
        .expect(200)
    ).body.days as { date: string; meals: number; consumingCustomers: number; stops: number }[];
    const eaten = days.find((d) => d.date === date)!;
    expect(eaten).toMatchObject({ meals: 9, consumingCustomers: 3 });
    const report = days.find((d) => d.date === dispatch)!;
    expect(report).toMatchObject({
      boxes: 3,
      uniqueAddresses: 2,
      routes: 2,
      couriers: 1,
      delivered: 3,
      failed: 0,
      reattempted: 2,
      codOutstanding: '0.00',
    });
    expect(report.stops).toBe(3); // two on the first route, one on the reattempt

    // Customers only see their own deliveries; customers cannot use driver or admin APIs.
    await b.c.get('/v1/driver/today').expect(403);
    await b.c.get(`/v1/admin/kitchens/${kitchenId}/shipments?date=${dispatch}`).expect(403);
  });
});
