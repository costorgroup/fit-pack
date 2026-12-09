import { type INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, localDateOf, type TLocalDate } from '../src/common/time/local-date.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { FISCAL_PROVIDER, type IFiscalProvider } from '../src/modules/fiscal/fiscal-provider.js';
import { FiscalService } from '../src/modules/fiscal/fiscal.service.js';
import { createTestApp } from './helpers.js';
import { opsHelpers, type TStaff } from './ops-helpers.js';
import { INSIDE_DEMO_ZONE } from './plan-helpers.js';

/**
 * Phase 7 exit check — pilot simulation: 16 customers (card and cash on delivery, lunch and
 * three-meal plans, allergies, separate addresses) go through one complete dispatch day with
 * the exceptional cases a pilot meets: an allergen added after lock, a customer not at home,
 * a refused cash payment, and a fiscal provider outage. At the end money, food, stock,
 * receipts and reports must all agree.
 */
let app: INestApplication;
let prisma: PrismaService;
const ops = opsHelpers(() => app);
let admin: TStaff & { userId: string };

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  admin = await ops.staff(['SUPER_ADMIN']);
});
afterAll(async () => app?.close());

type TRoute = {
  id: string;
  status: string;
  stops: {
    id: string;
    shipments: {
      id: string;
      orderNumber: string;
      unitCodes: string[];
      codAmount: string;
      codCollected: boolean;
    }[];
  }[];
};

describe('pilot simulation', () => {
  it('runs a full dispatch day for 16 customers with the exceptional cases and closes cleanly', async () => {
    const kitchenId = await ops.kitchenId();
    const dispatcher = await ops.staff(['DISPATCHER']);
    const finance = await ops.staff(['FINANCE']);
    const drivers = [await ops.staff(['DRIVER']), await ops.staff(['DRIVER'])];
    for (const d of drivers) {
      await admin
        .put(`/v1/admin/kitchens/${kitchenId}/drivers/${d.userId}`, { isActive: true })
        .expect(200);
    }
    const vans = await prisma.vehicle.findMany({
      where: { code: { in: ['KG-HL-01', 'KG-HL-02'] } },
      orderBy: { code: 'asc' },
    });

    // ── 16 customers: mixed payment, plans and allergies; one address each ──────
    const customers: {
      i: number;
      method: 'COD' | 'CARD';
      subscriptionId: string;
      orderId: string;
      c: Awaited<ReturnType<typeof ops.activated>>['c'];
    }[] = [];
    for (let i = 0; i < 16; i += 1) {
      const method = i % 3 === 0 ? 'COD' : 'CARD';
      const pkg = i % 4 === 1 ? 'TRIO' : 'LUNCH';
      const allergens = i % 5 === 2 ? ['MILK'] : [];
      const a = await ops.activated(allergens, { method, pkg });
      const sub = await prisma.subscription.findUniqueOrThrow({ where: { id: a.subscriptionId } });
      await prisma.customerAddress.update({
        where: { id: sub.addressId },
        data: {
          street: `Pilot ulica ${i + 1}`,
          houseNumber: String(i + 1),
          lat: (INSIDE_DEMO_ZONE.lat + ((i % 4) - 1.5) * 0.002).toFixed(6),
          lng: (INSIDE_DEMO_ZONE.lng + (Math.floor(i / 4) - 1.5) * 0.002).toFixed(6),
        },
      });
      customers.push({ i, method, subscriptionId: a.subscriptionId, orderId: a.orderId, c: a.c });
    }
    const X = customers[4]!; // adds an allergen after lock
    const F = customers[8]!; // not at home
    const R = customers[3]!; // refuses cash first
    expect(R.method).toBe('COD');

    const date = await ops.freshDate();
    let dispatch: TLocalDate = date;
    let windowStart = 0;
    for (const c of customers) {
      const moved = await ops.moveDay(c.subscriptionId, date);
      dispatch = moved.dispatch;
      windowStart = moved.window.startMinute;
    }

    // ── Exception 1: allergen added after lock blocks production until staff decide ──
    const dayX = await prisma.consumptionDay.findFirstOrThrow({
      where: { subscriptionId: X.subscriptionId, status: 'LOCKED' },
      include: { selections: true },
    });
    const snapshot = await prisma.recipeAllergenSnapshot.findFirstOrThrow({
      where: { recipeVersionId: dayX.selections[0]!.recipeVersionId! },
      orderBy: { createdAt: 'desc' },
    });
    const allergen = [...snapshot.contains, ...snapshot.mayContain, ...snapshot.crossContact].find(
      (a) => a !== 'NUTS',
    );
    expect(allergen).toBeTruthy();
    await X.c
      .put('/v1/me/onboarding/steps/allergens', {
        declaration: 'DECLARED',
        allergenCodes: [allergen],
        acceptAllergenPolicy: true,
      })
      .expect(200);
    const blocked = (
      await admin
        .get(`/v1/admin/kitchens/${kitchenId}/production/preview?date=${dispatch}`)
        .expect(200)
    ).body;
    expect(blocked.canLock).toBe(false);
    expect(blocked.blocked.some((b: { status: string }) => b.status === 'SAFETY_REVIEW')).toBe(
      true,
    );
    await admin
      .post(`/v1/admin/consumption-days/${dayX.id}/skip`, {
        reason: 'Kupac prijavio alergen posle zaključavanja; dan se pomera na kraj.',
      })
      .expect(200);

    // ── Kitchen: stock, lock, produce, QC, pack, verify ──────────────────────────
    const { plan } = await ops.produceAndPack(admin, dispatch);
    const portions = plan.batches.reduce(
      (n: number, b: { plannedPortions: number }) => n + b.plannedPortions,
      0,
    );
    expect(portions).toBe(
      customers.filter((c) => c !== X).reduce((n, c) => n + (c.i % 4 === 1 ? 3 : 1), 0),
    );

    // ── Dispatch: 15 boxes, two routes, two drivers ──────────────────────────────
    const boxes = (
      await dispatcher.post('/v1/admin/shipments/plan', { kitchenId, date: dispatch }).expect(200)
    ).body;
    expect(boxes.filter((s: { status: string }) => s.status === 'READY_FOR_DISPATCH')).toHaveLength(
      15,
    );
    const routes = (
      (
        await dispatcher
          .post('/v1/admin/routes/plan', { kitchenId, date: dispatch, maxStops: 8 })
          .expect(200)
      ).body as TRoute[]
    ).filter((r) => r.status === 'PLANNED' && r.stops.length > 0);
    expect(routes).toHaveLength(2);
    const assigned: TRoute[] = [];
    for (const [k, r] of routes.entries()) {
      assigned.push(
        (
          await dispatcher
            .post(`/v1/admin/routes/${r.id}/assign`, {
              driverUserId: drivers[k]!.userId,
              vehicleId: vans[k]!.id,
            })
            .expect(200)
        ).body,
      );
    }
    for (const [k, r] of assigned.entries()) {
      for (const code of r.stops.flatMap((s) => s.shipments.flatMap((b) => b.unitCodes))) {
        await drivers[k]!.post(`/v1/driver/routes/${r.id}/pickup`, { code }).expect(200);
      }
      await drivers[k]!.post(`/v1/driver/routes/${r.id}/start`, { temperatureC: '3.6' }).expect(
        200,
      );
    }
    ops.setClock(dispatch, windowStart + 15);

    // ── Delivery: cash collected exactly; F not home; R refuses cash ─────────────
    const orderNumbers = new Map<string, string>();
    for (const c of customers) {
      orderNumbers.set(
        (await prisma.order.findUniqueOrThrow({ where: { id: c.orderId } })).number,
        c.orderId,
      );
    }
    const numberOf = async (c: (typeof customers)[number]) =>
      (await prisma.order.findUniqueOrThrow({ where: { id: c.orderId } })).number;
    const fNumber = await numberOf(F);
    const rNumber = await numberOf(R);
    for (const [k, r] of assigned.entries()) {
      const driver = drivers[k]!;
      for (const stop of r.stops) {
        await driver.post(`/v1/driver/stops/${stop.id}/arrive`).expect(200);
        const box = stop.shipments[0]!;
        if (box.orderNumber === fNumber) {
          await driver
            .post(`/v1/driver/stops/${stop.id}/fail`, {
              type: 'CUSTOMER_ABSENT',
              note: 'Ne javlja se.',
            })
            .expect(200);
          continue;
        }
        if (box.orderNumber === rNumber) {
          await driver
            .post(`/v1/driver/stops/${stop.id}/fail`, {
              type: 'PAYMENT_REFUSED',
              note: 'Nema gotovine.',
            })
            .expect(200);
          continue;
        }
        for (const b of stop.shipments.filter((x) => Number(x.codAmount) > 0)) {
          await driver
            .post(`/v1/driver/stops/${stop.id}/cod-collect`, {
              shipmentId: b.id,
              amount: b.codAmount,
            })
            .expect(200);
        }
        await driver.post(`/v1/driver/stops/${stop.id}/deliver`).expect(200);
      }
    }

    // ── Exceptions: F discarded + credit for the day; R sent again and paid ──────
    const exceptions = (
      await dispatcher
        .get(`/v1/admin/kitchens/${kitchenId}/delivery-exceptions?status=OPEN`)
        .expect(200)
    ).body.filter((e: { dispatchDate: string }) => e.dispatchDate === dispatch) as {
      id: string;
      orderNumber: string;
    }[];
    expect(exceptions).toHaveLength(2);
    for (const e of exceptions) {
      await dispatcher
        .post(`/v1/admin/delivery-exceptions/${e.id}/resolve`, {
          resolution: e.orderNumber === fNumber ? 'DISCARD' : 'REATTEMPT',
          note:
            e.orderNumber === fNumber
              ? 'Kupac na putu; hrana se otpisuje.'
              : 'Kupac potvrdio telefonom, plaća u istom terminu.',
        })
        .expect(200);
    }
    const fOrder = await prisma.order.findUniqueOrThrow({ where: { id: F.orderId } });
    const dayValue = (Number(fOrder.totalAmount) / 5).toFixed(2);
    await admin
      .post(`/v1/admin/orders/${F.orderId}/refunds`, {
        amount: dayValue,
        method: 'CREDIT',
        reason: 'Neuspela dostava — dan nadoknađen kreditom',
      })
      .expect(201);
    expect((await F.c.get('/v1/me/credit').expect(200)).body.balance).toBe(dayValue);
    expect(
      await prisma.emailOutbox.count({
        where: { userId: fOrder.userId, template: 'delivery_failed' },
      }),
    ).toBe(1);

    const again = (
      (
        await dispatcher
          .post('/v1/admin/routes/plan', { kitchenId, date: dispatch, maxStops: 8 })
          .expect(200)
      ).body as TRoute[]
    ).find((r) => r.status === 'PLANNED' && r.stops.length > 0)!;
    const second = (
      await dispatcher
        .post(`/v1/admin/routes/${again.id}/assign`, {
          driverUserId: drivers[0]!.userId,
          vehicleId: vans[0]!.id,
        })
        .expect(200)
    ).body as TRoute;
    for (const code of second.stops[0]!.shipments[0]!.unitCodes) {
      await drivers[0]!.post(`/v1/driver/routes/${second.id}/pickup`, { code }).expect(200);
    }
    await drivers[0]!
      .post(`/v1/driver/routes/${second.id}/start`, { temperatureC: '3.2' })
      .expect(200);
    const rBox = second.stops[0]!.shipments[0]!;
    await drivers[0]!
      .post(`/v1/driver/stops/${second.stops[0]!.id}/cod-collect`, {
        shipmentId: rBox.id,
        amount: rBox.codAmount,
      })
      .expect(200);
    await drivers[0]!.post(`/v1/driver/stops/${second.stops[0]!.id}/deliver`).expect(200);

    // ── Fiscal: the provider fails once, then every receipt is issued ───────────
    const fiscal = app.get(FiscalService);
    const provider = app.get<IFiscalProvider>(FISCAL_PROVIDER);
    const issue = provider.issue.bind(provider);
    let outage = true;
    provider.issue = async (req) => {
      if (outage) {
        outage = false;
        throw new Error('ESIR timeout (pilot)');
      }
      return issue(req);
    };
    const pilotOrders = customers.map((c) => c.orderId);
    await fiscal.processDue(new Date(), 500);
    const failedDoc = await prisma.fiscalDocument.findFirst({
      where: { orderId: { in: pilotOrders }, status: 'FAILED' },
    });
    if (failedDoc)
      await finance.post(`/v1/admin/fiscal-documents/${failedDoc.id}/retry`).expect(204);
    await fiscal.processDue(new Date(), 500);
    provider.issue = issue;
    expect(
      await prisma.fiscalDocument.count({
        where: { orderId: { in: pilotOrders }, status: { not: 'ISSUED' } },
      }),
    ).toBe(0);
    const cardCount = customers.filter((c) => c.method === 'CARD').length;
    expect(
      await prisma.fiscalDocument.count({
        where: { orderId: { in: pilotOrders }, type: 'ADVANCE_SALE' },
      }),
    ).toBe(cardCount);
    expect(
      await prisma.fiscalDocument.count({
        where: { orderId: { in: pilotOrders }, type: 'NORMAL_SALE' },
      }),
    ).toBe(16 - cardCount);

    // ── Cash: each driver hands over exactly what was collected; finance settles ─
    for (const d of drivers) {
      const shift = (await d.get(`/v1/driver/cash-shift?date=${dispatch}`).expect(200)).body;
      await d
        .post('/v1/driver/cash-shift/submit', {
          countedAmount: shift.expectedAmount,
          date: dispatch,
        })
        .expect(200);
    }
    const shifts = (
      await finance
        .get(`/v1/admin/kitchens/${kitchenId}/cash-settlements?date=${dispatch}`)
        .expect(200)
    ).body as {
      id: string;
      driverUserId: string;
      expectedAmount: string;
      status: string;
    }[];
    for (const s of shifts.filter(
      (x) => drivers.some((d) => d.userId === x.driverUserId) && x.status === 'SUBMITTED',
    )) {
      await finance
        .post(`/v1/admin/cash-settlements/${s.id}/reconcile`, { countedAmount: s.expectedAmount })
        .expect(200);
    }

    // ── Everything agrees ───────────────────────────────────────────────────────
    const codOrders = await prisma.order.findMany({
      where: { id: { in: customers.filter((c) => c.method === 'COD').map((c) => c.orderId) } },
    });
    expect(codOrders.every((o) => o.paymentStatus === 'COD_COLLECTED')).toBe(true);
    const collected = await prisma.driverCashCollection.findMany({
      where: { orderId: { in: codOrders.map((o) => o.id) } },
    });
    expect(collected.reduce((a, c) => a + Number(c.amount), 0)).toBeCloseTo(
      codOrders.reduce((a, o) => a + Number(o.totalAmount), 0),
      2,
    );
    const delivered = await prisma.deliveryBatch.findMany({
      where: { orderId: { in: pilotOrders }, dispatchDate: new Date(`${dispatch}T00:00:00Z`) },
    });
    expect(delivered.filter((s) => s.status === 'DELIVERED')).toHaveLength(14);
    expect(delivered.filter((s) => s.status === 'FAILED')).toHaveLength(1);
    const unitsDelivered = await prisma.packageUnit.count({
      where: {
        productionBatch: { plan: { productionDate: new Date(`${dispatch}T00:00:00Z`) } },
        status: 'DELIVERED',
      },
    });
    const fUnits = customers[8]!.i % 4 === 1 ? 3 : 1;
    expect(unitsDelivered).toBe(portions - fUnits);
    expect(
      await prisma.packageUnit.count({ where: { userId: fOrder.userId, status: 'DISCARDED' } }),
    ).toBe(fUnits);
    const negative = await prisma.$queryRaw<
      unknown[]
    >`SELECT "lotId" FROM "stock_movement" GROUP BY "lotId" HAVING SUM("quantity") < 0`;
    expect(negative).toEqual([]);
    for (const c of customers.filter((x) => x !== X)) {
      const day = await prisma.consumptionDay.findFirstOrThrow({
        where: { subscriptionId: c.subscriptionId, localDate: new Date(`${date}T00:00:00Z`) },
      });
      expect(
        await prisma.entitlementEntry.count({
          where: { consumptionDayId: day.id, type: 'CONSUME' },
        }),
      ).toBe(1);
    }

    const rec = (
      await finance
        .get(
          `/v1/admin/finance/reconciliation?from=${localDateOf(new Date())}&to=${localDateOf(new Date())}`,
        )
        .expect(200)
    ).body;
    const pilotNumbers = new Set(orderNumbers.keys());
    const pilotIssues = rec.issues.filter(
      (i: { orderNumber: string | null; severity: string }) =>
        i.orderNumber && pilotNumbers.has(i.orderNumber) && i.severity === 'BLOCKER',
    );
    expect(pilotIssues).toEqual([]);

    const report = (
      await dispatcher
        .get(
          `/v1/admin/kitchens/${kitchenId}/reports/operations?from=${dispatch}&to=${addDays(dispatch, 1)}`,
        )
        .expect(200)
    ).body;
    const day = report.days.find((d: { date: string }) => d.date === dispatch);
    expect(day).toMatchObject({
      boxes: 15,
      delivered: 14,
      failed: 1,
      reattempted: 1,
      routes: 3,
      couriers: 2,
      codOutstanding: '0.00',
    });
    expect(day.uniqueAddresses).toBe(15);
    const summary = (
      await admin
        .get(`/v1/admin/kitchens/${kitchenId}/analytics?from=${dispatch}&to=${dispatch}`)
        .expect(200)
    ).body;
    const deliveryGroup = summary.groups.find((g: { key: string }) => g.key === 'delivery');
    expect(
      Number(deliveryGroup.metrics.find((m: { key: string }) => m.key === 'delivered').value),
    ).toBeGreaterThanOrEqual(14);
  }, 240_000);
});
