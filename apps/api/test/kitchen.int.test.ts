import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Clock } from '../src/common/time/clock.js';
import { addDays, localTimeToInstant, type TLocalDate } from '../src/common/time/local-date.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './helpers.js';
import { opsHelpers, type TStaff } from './ops-helpers.js';

/**
 * Phase 5 exit check: approved demand creates a traceable kitchen batch, a supplier purchase
 * order and packed physical units without stock inconsistencies.
 *
 * The test database persists between runs, so each run moves its customers' days to a fresh
 * dispatch date after every existing lot expiry: no plan exists yet and perishable stock is
 * guaranteed short (a purchase order is always needed).
 */
let app: INestApplication;
let prisma: PrismaService;
let kitchenId: string;

let admin: TStaff;

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  kitchenId = (await prisma.kitchen.findFirstOrThrow({ where: { name: 'DEMO kuhinja' } })).id;
  admin = await staff(['SUPER_ADMIN']);
  // Stale open orders from aborted runs would count as incoming stock.
  await prisma.purchaseOrder.updateMany({
    where: { kitchenId, status: { in: ['DRAFT', 'SENT'] }, receipts: { none: {} } },
    data: { status: 'CANCELLED' },
  });
});
afterAll(async () => app?.close());

const { staff, activated, freshDate, moveDay } = opsHelpers(() => app);
const moveFirstDay = (subscriptionId: string, date: TLocalDate) => moveDay(subscriptionId, date, 0);

const balance = async (subscriptionId: string) =>
  (await prisma.entitlementEntry.aggregate({ where: { subscriptionId }, _sum: { quantity: true } }))
    ._sum.quantity;

const negativeLots = async () =>
  prisma.$queryRaw<{ lotId: string }[]>`
    SELECT "lotId" FROM "stock_movement" GROUP BY "lotId" HAVING SUM("quantity") < 0`;

describe('production, procurement, packing and traceability', () => {
  it('turns approved demand into a purchase order, a traceable batch and verified boxes', async () => {
    const a = await activated();
    const b = await activated();
    const date = await freshDate();
    const dayA = await moveFirstDay(a.subscriptionId, date);
    const dayB = await moveFirstDay(b.subscriptionId, date);
    expect(dayB.dispatch).toBe(dayA.dispatch);
    const dispatch = dayA.dispatch;
    const balanceBefore = await balance(a.subscriptionId);

    // Preview: three meals each, everything perishable short at that date.
    const preview = (
      await admin
        .get(`/v1/admin/kitchens/${kitchenId}/production/preview?date=${dispatch}`)
        .expect(200)
    ).body;
    expect(preview).toMatchObject({
      planId: null,
      dayCount: 2,
      notLocked: 0,
      blocked: [],
      canLock: true,
    });
    expect(preview.lines.reduce((n: number, l: { portions: number }) => n + l.portions, 0)).toBe(6);
    expect(preview.needs.some((n: { shortage: string }) => Number(n.shortage) > 0)).toBe(true);

    // Lock: batches, requirements, IN_PRODUCTION days and exactly one CONSUME per day.
    const plan = (
      await admin.post('/v1/admin/production-plans', { kitchenId, date: dispatch }).expect(201)
    ).body;
    expect(plan.batches.length).toBeGreaterThanOrEqual(1);
    await admin.post('/v1/admin/production-plans', { kitchenId, date: dispatch }).expect(409);
    for (const day of [dayA, dayB]) {
      const row = await prisma.consumptionDay.findUniqueOrThrow({
        where: { id: day.dayId },
        include: { selections: true },
      });
      expect(row.status).toBe('IN_PRODUCTION');
      expect(row.selections.every((s) => s.productionBatchId)).toBe(true);
      expect(
        await prisma.entitlementEntry.count({
          where: { consumptionDayId: day.dayId, type: 'CONSUME' },
        }),
      ).toBe(1);
    }
    expect(await balance(a.subscriptionId)).toBe(balanceBefore);
    await expect(
      prisma.entitlementEntry.create({
        data: {
          subscriptionId: a.subscriptionId,
          consumptionDayId: dayA.dayId,
          type: 'CONSUME',
          quantity: 0,
        },
      }),
    ).rejects.toThrow();

    // Not enough stock yet: issuing is refused.
    // Food-safety timing: three days early the use-by would end before the meal's day.
    const clock = app.get(Clock);
    clock.now = () => localTimeToInstant(addDays(dispatch, -3), 18 * 60);
    const early = await admin
      .post(`/v1/admin/production-batches/${plan.batches[0].id}/start`)
      .expect(422);
    expect(early.body).toMatchObject({ code: 'PRODUCTION_BLOCKED' });
    expect(early.body.message).toContain('Prerano');
    // From here on the kitchen works on the dispatch day, in the afternoon shift.
    clock.now = () => localTimeToInstant(dispatch, 18 * 60);

    const batchId = plan.batches[0].id as string;
    expect(plan.batches[0].fullyCovered).toBe(false);
    expect(
      (await admin.post(`/v1/admin/production-batches/${batchId}/start`).expect(409)).body.code,
    ).toBe('STOCK_SHORTAGE');

    // Requisition → purchase orders (pack-rounded) → send → receive.
    const proc = (
      await admin
        .post('/v1/admin/procurement-plans', {
          kitchenId,
          fromDate: dispatch,
          toDate: dispatch,
          includeForecast: false,
          bufferPercent: 10,
        })
        .expect(201)
    ).body;
    const chicken = proc.items.find((i: { name: string }) => i.name === 'Pileći file');
    if (chicken) {
      expect(Number(chicken.committedDemand)).toBeGreaterThan(0);
      expect(chicken.packs).toBe(
        Math.ceil((Number(chicken.shortage) - 1e-9) / Number(chicken.packQuantity)),
      );
    }
    expect(
      proc.items.every(
        (i: { packs: number; shortage: string }) => Number(i.shortage) === 0 || i.packs > 0,
      ),
    ).toBe(true);
    const item = proc.items.find((i: { packs: number }) => i.packs > 0);
    await admin
      .put(`/v1/admin/procurement-plans/${proc.id}/items/${item.id}`, {
        packs: item.packs + 1,
        reason: 'Rezerva za vikend',
      })
      .expect(200);
    const approved = (
      await admin.post(`/v1/admin/procurement-plans/${proc.id}/approve`).expect(200)
    ).body;
    expect(approved.status).toBe('APPROVED');
    expect(approved.purchaseOrderIds.length).toBeGreaterThanOrEqual(1);
    await admin.post(`/v1/admin/procurement-plans/${proc.id}/approve`).expect(409);

    let lotCode = '';
    for (const [index, poId] of approved.purchaseOrderIds.entries()) {
      const po = (await admin.get(`/v1/admin/purchase-orders/${poId}`).expect(200)).body;
      expect(po.number).toMatch(/^PO-\d{6}$/);
      // A draft cannot be received.
      await admin.post(`/v1/admin/purchase-orders/${poId}/receipts`, { lines: [] }).expect(422);
      await admin
        .post(`/v1/admin/purchase-orders/${poId}/send`, { expectedDeliveryDate: dispatch })
        .expect(200);
      lotCode = `T-${randomUUID().slice(0, 8)}`;
      const lines = po.lines.map(
        (l: { id: string; packs: number; packPrice: string }, i: number) => ({
          purchaseOrderLineId: l.id,
          acceptedPacks: l.packs,
          rejectedPacks: 0,
          lotCode: `${lotCode}-${i}`,
          expiryDate: addDays(date, 3),
          // One line costs a little more than ordered: the variance is reported.
          actualPackPrice:
            index === 0 && i === 0 ? (Number(l.packPrice) + 10).toFixed(2) : l.packPrice,
          temperatureC: '3.5',
        }),
      );
      const over = [{ ...lines[0], acceptedPacks: po.lines[0].packs + 1 }];
      await admin.post(`/v1/admin/purchase-orders/${poId}/receipts`, { lines: over }).expect(422);
      const received = (
        await admin.post(`/v1/admin/purchase-orders/${poId}/receipts`, { lines }).expect(200)
      ).body;
      expect(received.status).toBe('RECEIVED');
      if (index === 0)
        expect(received.receipts[0].priceVariance).toBe((10 * po.lines[0].packs).toFixed(2));
    }

    // Every batch: issue (FEFO, exact lots) → complete → QC → approve → pack.
    const units: string[] = [];
    for (const batch of plan.batches) {
      const started = (
        await admin.post(`/v1/admin/production-batches/${batch.id}/start`).expect(200)
      ).body;
      expect(started.status).toBe('IN_PROGRESS');
      expect(Number(started.actualMaterialCost)).toBeGreaterThan(0);
      expect(
        started.requirements.every(
          (r: { required: string; consumed: string }) => r.consumed === r.required,
        ),
      ).toBe(true);
      await admin
        .post(`/v1/admin/production-batches/${batch.id}/complete`, {
          producedPortions: batch.plannedPortions - 1,
          wastedPortions: 0,
        })
        .expect(422);
      const done = (
        await admin
          .post(`/v1/admin/production-batches/${batch.id}/complete`, {
            producedPortions: batch.plannedPortions,
            wastedPortions: 0,
          })
          .expect(200)
      ).body;
      expect(done.status).toBe('QC_PENDING');
      expect(new Date(done.useByAt).getTime()).toBeGreaterThan(Date.now());
      expect(
        (await admin.post(`/v1/admin/production-batches/${batch.id}/approve`).expect(422)).body
          .code,
      ).toBe('QC_INCOMPLETE');
      for (const checkName of done.requiredChecks) {
        await admin
          .post(`/v1/admin/production-batches/${batch.id}/checks`, {
            checkName,
            result: 'PASS',
            measurement: '78 °C',
          })
          .expect(200);
      }
      await admin.post(`/v1/admin/production-batches/${batch.id}/approve`).expect(200);
      const packed = (await admin.post(`/v1/admin/production-batches/${batch.id}/pack`).expect(200))
        .body;
      expect(packed.status).toBe('PACKED');
      expect(packed.unitCount).toBe(batch.plannedPortions);
    }
    expect(await negativeLots()).toEqual([]);

    // Two boxes, one per customer; scanning verifies, wrong box and allergens are refused.
    const manifests = (
      await admin.get(`/v1/admin/kitchens/${kitchenId}/manifests?date=${dispatch}`).expect(200)
    ).body;
    const mine = manifests as {
      id: string;
      orderNumber: string;
      units: { code: string; allergens: string[] }[];
    }[];
    const subA = await prisma.subscription.findUniqueOrThrow({
      where: { id: a.subscriptionId },
      include: { order: true },
    });
    const subB = await prisma.subscription.findUniqueOrThrow({
      where: { id: b.subscriptionId },
      include: { order: true },
    });
    const boxA = mine.find((m) => m.orderNumber === subA.order.number)!;
    const boxB = mine.find((m) => m.orderNumber === subB.order.number)!;
    expect(boxA.units).toHaveLength(3);
    expect(boxB.units).toHaveLength(3);
    units.push(boxA.units[0]!.code, boxB.units[0]!.code);

    const wrong = await admin
      .post(`/v1/admin/manifests/${boxB.id}/scan`, { code: boxA.units[0]!.code })
      .expect(422);
    expect(wrong.body.code).toBe('WRONG_PACKAGE');
    const verified = (
      await admin
        .post(`/v1/admin/manifests/${boxA.id}/scan`, { code: boxA.units[0]!.code })
        .expect(200)
    ).body;
    expect(verified).toMatchObject({ verifiedCount: 1 });
    expect(verified.status).not.toBe('VERIFIED');
    for (const u of boxA.units.slice(1))
      await admin.post(`/v1/admin/manifests/${boxA.id}/scan`, { code: u.code }).expect(200);
    await admin
      .post(`/v1/admin/manifests/${boxA.id}/scan`, { code: boxA.units[0]!.code })
      .expect(200);
    expect(
      (await prisma.consumptionDay.findUniqueOrThrow({ where: { id: dayA.dayId } })).status,
    ).toBe('PACKED');

    // Customer B reports an allergen the meal carries: the unit may not go into the box.
    const unitB = boxB.units[0]!;
    if (unitB.allergens.length > 0) {
      const allergen = await prisma.allergen.findUniqueOrThrow({
        where: { code: unitB.allergens[0]! },
      });
      const userB = (
        await prisma.subscription.findUniqueOrThrow({ where: { id: b.subscriptionId } })
      ).userId;
      await prisma.customerAllergen.create({ data: { userId: userB, allergenId: allergen.id } });
      const refused = await admin
        .post(`/v1/admin/manifests/${boxB.id}/scan`, { code: unitB.code })
        .expect(422);
      expect(refused.body.code).toBe('ALLERGEN_RESTRICTION');
      await prisma.customerAllergen.delete({
        where: { userId_allergenId: { userId: userB, allergenId: allergen.id } },
      });
    }
    for (const u of boxB.units)
      await admin.post(`/v1/admin/manifests/${boxB.id}/scan`, { code: u.code }).expect(200);
    expect(
      (await prisma.consumptionDay.findUniqueOrThrow({ where: { id: dayB.dayId } })).status,
    ).toBe('PACKED');
    const labels = (await admin.get(`/v1/admin/manifests/${boxA.id}/labels`).expect(200)).body;
    expect(labels.map((l: { code: string }) => l.code)).toContain(boxA.units[0]!.code);
    expect(labels[0]).toMatchObject({ orderNumber: subA.order.number });
    expect(labels[0].batchCode).toMatch(/^B\d{6}-/);

    // Traceability both ways: unit → lots/suppliers, received lot → batch → customer.
    const unitTrace = (await admin.get(`/v1/admin/package-units/${units[0]}/trace`).expect(200))
      .body;
    expect(unitTrace.lots.length).toBeGreaterThan(0);
    // Perishables at this date can only come from this run's receipts (`T-…` lots).
    const receivedLot = unitTrace.lots.find((l: { lotCode: string }) => l.lotCode.startsWith('T-'));
    expect(receivedLot?.supplierName).toBeTruthy();
    const lotTrace = (
      await admin.get(`/v1/admin/stock-lots/${receivedLot.lotId}/trace`).expect(200)
    ).body;
    const customers = lotTrace.batches.flatMap(
      (x: { customers: { unitCode: string; email: string | null }[] }) => x.customers,
    );
    expect(customers.map((x: { unitCode: string }) => x.unitCode)).toContain(units[0]);
    expect(customers[0].email).toContain('@');

    // The customer's summary counts the packed day as no longer editable.
    const calendar = (await a.c.get('/v1/me/calendar').expect(200)).body;
    expect(calendar.subscriptions[0]).toMatchObject({ lockedDays: 1, purchasedDays: 5 });
  });

  it('refuses to lock while a meal is unresolved and keeps staff to their permissions', async () => {
    const c = await activated();
    const date = await freshDate();
    const day = await moveFirstDay(c.subscriptionId, date);
    await prisma.mealSelection.updateMany({
      where: { consumptionDayId: day.dayId },
      data: { status: 'ACTION_REQUIRED', reason: 'Test: nema bezbednog obroka' },
    });
    const preview = (
      await admin
        .get(`/v1/admin/kitchens/${kitchenId}/production/preview?date=${day.dispatch}`)
        .expect(200)
    ).body;
    expect(preview.canLock).toBe(false);
    expect(preview.blocked[0]).toMatchObject({ status: 'ACTION_REQUIRED' });
    const refused = await admin
      .post('/v1/admin/production-plans', { kitchenId, date: day.dispatch })
      .expect(422);
    expect(refused.body.code).toBe('PRODUCTION_BLOCKED');

    const packer = await staff(['PACKER']);
    await packer.get(`/v1/admin/kitchens/${kitchenId}/stock`).expect(403);
    await packer.post('/v1/admin/production-plans', { kitchenId, date: day.dispatch }).expect(403);
    await packer.get(`/v1/admin/kitchens/${kitchenId}/manifests?date=${day.dispatch}`).expect(200);
    const chef = await staff(['CHEF']);
    await chef
      .get(`/v1/admin/kitchens/${kitchenId}/production/preview?date=${day.dispatch}`)
      .expect(200);
    await chef.post('/v1/admin/production-plans', { kitchenId, date: day.dispatch }).expect(403);
    await chef
      .post('/v1/admin/procurement-plans', {
        kitchenId,
        fromDate: day.dispatch,
        toDate: day.dispatch,
        includeForecast: false,
        bufferPercent: 0,
      })
      .expect(403);
    await c.c.get(`/v1/admin/kitchens/${kitchenId}/stock`).expect(403);
  });

  it('never lets stock go below zero or below what production reserved', async () => {
    const ingredient = await prisma.ingredient.findFirstOrThrow({ where: { sku: 'DEMO-SALT' } });
    const lotCode = `ADJ-${randomUUID().slice(0, 8)}`;
    const stock = (
      await admin
        .post(`/v1/admin/kitchens/${kitchenId}/stock-lots`, {
          ingredientId: ingredient.id,
          quantity: '1',
          unit: 'KG',
          totalNetCost: '80.00',
          lotCode,
          reason: 'Test: kupovina bez narudžbenice',
        })
        .expect(201)
    ).body;
    const lot = stock
      .flatMap(
        (i: { lots: { id: string; lotCode: string; onHand: string; unitCost: string }[] }) =>
          i.lots,
      )
      .find((l: { lotCode: string }) => l.lotCode === lotCode);
    expect(lot).toMatchObject({ onHand: '1000.0000', unitCost: '0.080000' });
    const tooMuch = await admin
      .post('/v1/admin/stock-adjustments', {
        lotId: lot.id,
        type: 'WASTE',
        quantity: '1000.5',
        reason: 'Test otpis',
      })
      .expect(409);
    expect(tooMuch.body.code).toBe('STOCK_SHORTAGE');
    await admin
      .post('/v1/admin/stock-adjustments', {
        lotId: lot.id,
        type: 'WASTE',
        quantity: '250',
        reason: 'Test otpis',
      })
      .expect(201);
    const movements = (
      await admin.get(`/v1/admin/kitchens/${kitchenId}/stock-movements?lotId=${lot.id}`).expect(200)
    ).body;
    expect(movements.map((m: { type: string; quantity: string }) => [m.type, m.quantity])).toEqual([
      ['WASTE', '-250.0000'],
      ['RECEIPT', '1000.0000'],
    ]);
    // The ledger is append-only and the balance guard holds at the database level too.
    await expect(prisma.stockMovement.deleteMany({ where: { lotId: lot.id } })).rejects.toThrow();
    await expect(
      prisma.stockMovement.create({
        data: { kitchenId, lotId: lot.id, type: 'CONSUME', quantity: '-800' },
      }),
    ).rejects.toThrow();
    // Quarantine removes the lot from availability.
    const quarantined = (
      await admin
        .post(`/v1/admin/stock-lots/${lot.id}/quarantine`, {
          reason: 'Test: povlačenje dobavljača',
        })
        .expect(200)
    ).body;
    expect(quarantined.status).toBe('QUARANTINED');
  });
});
