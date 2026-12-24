import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { ScheduleService } from '../src/modules/subscriptions/schedule.service.js';
import { DevelopmentPaymentProvider } from '../src/modules/payments/providers/development.provider.js';
import { PAYMENT_PROVIDER } from '../src/modules/payments/providers/payment-provider.js';
import { JobsService } from '../src/modules/subscriptions/jobs.service.js';
import { createTestApp } from './helpers.js';
import { createStaff, PASSWORD, WEB_ORIGIN } from './int-helpers.js';
import { planHelpers, type TPlanCustomer } from './plan-helpers.js';

/**
 * Phase 4 exit check: a development-adapter payment activates a real subscription exactly
 * once, and every change locks correctly at its cutoff.
 */
let app: INestApplication;
let prisma: PrismaService;
let jobs: JobsService;
let provider: DevelopmentPaymentProvider;
const server = () => app.getHttpServer();
const { customer, configure } = planHelpers(() => app);
type TAgent = ReturnType<typeof request.agent>;
let admin: {
  post: (u: string) => request.Test;
  put: (u: string) => request.Test;
  get: (u: string) => request.Test;
};

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  jobs = app.get(JobsService);
  provider = app.get(PAYMENT_PROVIDER);
  const agent: TAgent = (await createStaff(app, ['SUPER_ADMIN'])).agent;
  admin = {
    get: (u) => agent.get(u).set('x-fp-client', 'admin'),
    post: (u) => agent.post(u).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
    put: (u) => agent.put(u).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
  };
});
afterAll(async () => app?.close());

/** Configured customer with a fresh quote. */
const quoted = async (options: Parameters<typeof configure>[1] = {}) => {
  const c = await customer();
  await configure(c, options);
  const quote = (await c.post('/v1/me/onboarding/quote').expect(201)).body;
  return { c, quote };
};

const checkout = (c: TPlanCustomer, body: object, key = randomUUID()) =>
  c.post('/v1/checkouts', body).set('Idempotency-Key', key);

const intentOf = (redirectUrl: string) => new URL(redirectUrl).searchParams.get('intent')!;
const devComplete = (intentId: string, outcome: 'SUCCESS' | 'FAILURE') =>
  request(server()).post(`/v1/dev/payments/${intentId}/complete`).send({ outcome });

const balance = async (subscriptionId: string) =>
  (await prisma.entitlementEntry.aggregate({ where: { subscriptionId }, _sum: { quantity: true } }))
    ._sum.quantity;

describe('online payment (development adapter)', () => {
  it('activates a subscription exactly once, whatever the webhook does', async () => {
    const { c, quote } = await quoted();
    const methods = (await c.get(`/v1/me/payment-methods?quoteId=${quote.id}`).expect(200)).body;
    expect(methods.find((m: { method: string }) => m.method === 'CARD').eligible).toBe(true);
    // Cash on delivery is limited to short packages (10 days > 5).
    expect(methods.find((m: { method: string }) => m.method === 'COD').eligible).toBe(false);

    const key = randomUUID();
    const body = { quoteId: quote.id, paymentMethod: 'CARD', acceptTerms: true };
    const first = (await checkout(c, body, key).expect(201)).body;
    expect(first.order).toMatchObject({
      status: 'PENDING_PAYMENT',
      paymentStatus: 'PENDING',
      totalAmount: quote.totalAmount,
      subscriptionId: null,
    });
    expect(first.payment.redirectUrl).toContain('/checkout/dev-pay?intent=');
    // Same Idempotency-Key → same order; another key for the same quote → conflict.
    const replay = (await checkout(c, body, key).expect(201)).body;
    expect(replay.order.id).toBe(first.order.id);
    await checkout(c, body).expect(409);
    // A browser redirect alone changes nothing: status is still pending.
    expect((await c.get(`/v1/checkouts/${first.order.id}`).expect(200)).body.order.status).toBe(
      'PENDING_PAYMENT',
    );

    const intentId = intentOf(first.payment.redirectUrl);
    const paid = (await devComplete(intentId, 'SUCCESS').expect(200)).body;
    expect(paid.result).toBe('PAID');

    const status = (await c.get(`/v1/checkouts/${first.order.id}`).expect(200)).body.order;
    expect(status).toMatchObject({ status: 'CONFIRMED', paymentStatus: 'PAID' });
    const subscriptionId = status.subscriptionId as string;
    expect(subscriptionId).toBeTruthy();

    // Exactly-once: replaying the same signed event, or a new success event, changes nothing.
    const intent = await prisma.paymentIntent.findUniqueOrThrow({ where: { id: intentId } });
    const event = {
      eventId: `replay_${randomUUID()}`,
      type: 'payment.succeeded' as const,
      providerReference: intent.providerReference!,
      amount: intent.amount.toFixed(2),
      currency: 'RSD',
      orderNumber: first.order.number,
    };
    const signed = provider.buildWebhook(event);
    const send = () =>
      request(server())
        .post('/v1/payment-webhooks/development')
        .set(signed.headers)
        .set('content-type', 'application/json')
        .send(signed.body.toString());
    expect((await send().expect(200)).body.result).toBe('ALREADY_PAID');
    expect((await send().expect(200)).body.result).toBe('DUPLICATE:ALREADY_PAID');

    expect(await prisma.subscription.count({ where: { orderId: first.order.id } })).toBe(1);
    const days = await prisma.consumptionDay.count({
      where: { subscriptionId, status: 'SCHEDULED' },
    });
    expect(days).toBe(15); // 21-day plan, weekdays only (ADR 029)
    expect(await balance(subscriptionId)).toBe(0);
    expect(
      await prisma.financialLedgerEntry.count({
        where: { orderId: first.order.id, type: 'CAPTURE' },
      }),
    ).toBe(1);
    expect(
      await prisma.windowReservation.count({
        where: { orderId: first.order.id, status: 'CONFIRMED' },
      }),
    ).toBe(15);
    expect(
      await prisma.emailOutbox.count({ where: { toEmail: c.email, template: 'order_confirmed' } }),
    ).toBe(1);
  });

  it('records a failed payment, allows a retry and then activates', async () => {
    const { c, quote } = await quoted();
    const first = (
      await checkout(c, { quoteId: quote.id, paymentMethod: 'IPS', acceptTerms: true }).expect(201)
    ).body;
    await devComplete(intentOf(first.payment.redirectUrl), 'FAILURE').expect(200);
    const failed = (await c.get(`/v1/checkouts/${first.order.id}`).expect(200)).body;
    expect(failed.order).toMatchObject({
      status: 'PENDING_PAYMENT',
      paymentStatus: 'FAILED',
      subscriptionId: null,
    });
    expect(failed.payment).toBeNull();

    const retry = (await c.post(`/v1/payments/${first.order.id}/start`).expect(200)).body;
    await devComplete(intentOf(retry.payment.redirectUrl), 'SUCCESS').expect(200);
    const done = (await c.get(`/v1/checkouts/${first.order.id}`).expect(200)).body.order;
    expect(done.status).toBe('CONFIRMED');
    expect(done.payments.map((p: { status: string }) => p.status)).toEqual(['FAILED', 'PAID']);
  });

  it('rejects bad signatures and payments that do not match the order', async () => {
    const forged = await request(server())
      .post('/v1/payment-webhooks/development')
      .set('fp-signature', `t=${Math.floor(Date.now() / 1000)},v1=${'0'.repeat(64)}`)
      .set('content-type', 'application/json')
      .send(JSON.stringify({ eventId: 'x' }))
      .expect(400);
    expect(forged.body.code).toBe('WEBHOOK_INVALID');

    const { c, quote } = await quoted();
    const first = (
      await checkout(c, { quoteId: quote.id, paymentMethod: 'CARD', acceptTerms: true }).expect(201)
    ).body;
    const intent = await prisma.paymentIntent.findUniqueOrThrow({
      where: { id: intentOf(first.payment.redirectUrl) },
    });
    const signed = provider.buildWebhook({
      eventId: `mismatch_${randomUUID()}`,
      type: 'payment.succeeded',
      providerReference: intent.providerReference!,
      amount: '1.00',
      currency: 'RSD',
      orderNumber: first.order.number,
    });
    const res = await request(server())
      .post('/v1/payment-webhooks/development')
      .set(signed.headers)
      .set('content-type', 'application/json')
      .send(signed.body.toString())
      .expect(200);
    expect(res.body.result).toBe('REJECTED_MISMATCH');
    const order = await prisma.order.findUniqueOrThrow({ where: { id: first.order.id } });
    expect(order.status).toBe('PENDING_PAYMENT');
  });

  it('expires unpaid orders but honours a payment that arrives late', async () => {
    const { c, quote } = await quoted();
    const first = (
      await checkout(c, { quoteId: quote.id, paymentMethod: 'CARD', acceptTerms: true }).expect(201)
    ).body;
    await prisma.order.update({
      where: { id: first.order.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(await jobs.expireOrders()).toBeGreaterThanOrEqual(1);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: first.order.id } })).status).toBe(
      'EXPIRED',
    );
    await c.post(`/v1/payments/${first.order.id}/start`).expect(409);

    const intent = await prisma.paymentIntent.findFirstOrThrow({
      where: { orderId: first.order.id },
    });
    const signed = provider.buildWebhook({
      eventId: `late_${randomUUID()}`,
      type: 'payment.succeeded',
      providerReference: intent.providerReference!,
      amount: intent.amount.toFixed(2),
      currency: 'RSD',
      orderNumber: first.order.number,
    });
    await request(server())
      .post('/v1/payment-webhooks/development')
      .set(signed.headers)
      .set('content-type', 'application/json')
      .send(signed.body.toString())
      .expect(200);
    const order = await prisma.order.findUniqueOrThrow({
      where: { id: first.order.id },
      include: { subscription: true, events: true },
    });
    expect(order.status).toBe('CONFIRMED');
    expect(order.subscription).not.toBeNull();
    expect(order.events.map((e) => e.type)).toContain('LATE_PAYMENT_ACCEPTED');
  });
});

describe('cash on delivery and method rules', () => {
  it('needs explicit acceptance and activates without online payment', async () => {
    const { c, quote } = await quoted({ pkg: 'PART_LD', durationCode: 'W1' });
    const body = { quoteId: quote.id, paymentMethod: 'COD', acceptTerms: true };
    const refused = await checkout(c, body).expect(422);
    expect(refused.body.fieldErrors.acceptCashOnDelivery).toBeDefined();
    const res = (await checkout(c, { ...body, acceptCashOnDelivery: true }).expect(201)).body;
    expect(res.payment).toBeNull();
    expect(res.order).toMatchObject({ status: 'CONFIRMED', paymentStatus: 'COD_PENDING' });
    expect(res.order.subscriptionId).toBeTruthy();
    // Nothing was collected, so nothing is in the money ledger yet.
    expect(await prisma.financialLedgerEntry.count({ where: { orderId: res.order.id } })).toBe(0);
  });

  it('enforces a disabled method on the server, not only in the UI', async () => {
    const before = await prisma.paymentMethodConfig.findUniqueOrThrow({ where: { method: 'COD' } });
    const update = (isEnabled: boolean) =>
      admin
        .put('/v1/admin/settings/payment-methods/COD')
        .send({
          isEnabled,
          displayOrder: before.displayOrder,
          label: before.label,
          description: before.description,
          cityIds: before.cityIds,
          maxConsumptionDays: before.maxConsumptionDays,
          maxAmount: before.maxAmount?.toFixed(2) ?? null,
          reason: 'Integracioni test',
        })
        .expect(200);
    try {
      await update(false);
      const { c, quote } = await quoted({ pkg: 'PART_LD', durationCode: 'W1' });
      const methods = (await c.get(`/v1/me/payment-methods?quoteId=${quote.id}`).expect(200)).body;
      expect(methods.map((m: { method: string }) => m.method)).not.toContain('COD');
      const res = await checkout(c, {
        quoteId: quote.id,
        paymentMethod: 'COD',
        acceptTerms: true,
        acceptCashOnDelivery: true,
      }).expect(422);
      expect(res.body.code).toBe('PAYMENT_METHOD_UNAVAILABLE');
    } finally {
      await update(before.isEnabled);
    }
  });

  it('refuses checkout for unverified e-mail and without an Idempotency-Key', async () => {
    const { c, quote } = await quoted();
    await c
      .post('/v1/checkouts', { quoteId: quote.id, paymentMethod: 'CARD', acceptTerms: true })
      .expect(400);
    await prisma.user.update({ where: { id: c.userId }, data: { emailVerifiedAt: null } });
    const login = await request(server())
      .post('/v1/auth/login')
      .set('x-fp-client', 'mobile')
      .send({ email: c.email, password: PASSWORD })
      .expect(200);
    const res = await request(server())
      .post('/v1/checkouts')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .set('Idempotency-Key', randomUUID())
      .send({ quoteId: quote.id, paymentMethod: 'CARD', acceptTerms: true })
      .expect(403);
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('refuses a full delivery window', async () => {
    const a = await quoted({ pkg: 'PART_LD', durationCode: 'W1' });
    const order = (
      await checkout(a.c, {
        quoteId: a.quote.id,
        paymentMethod: 'COD',
        acceptTerms: true,
        acceptCashOnDelivery: true,
      }).expect(201)
    ).body.order;
    const reservation = await prisma.windowReservation.findFirstOrThrow({
      where: { orderId: order.id },
      orderBy: { deliveryDate: 'asc' },
    });
    const window = await prisma.deliveryWindowTemplate.findUniqueOrThrow({
      where: { id: reservation.windowTemplateId },
    });
    const used = await prisma.windowReservation.count({
      where: {
        windowTemplateId: window.id,
        deliveryDate: reservation.deliveryDate,
        status: 'CONFIRMED',
      },
    });
    await prisma.deliveryWindowTemplate.update({
      where: { id: window.id },
      data: { maxStops: used },
    });
    try {
      const b = await quoted({ pkg: 'PART_LD', durationCode: 'W1' });
      const res = await checkout(b.c, {
        quoteId: b.quote.id,
        paymentMethod: 'COD',
        acceptTerms: true,
        acceptCashOnDelivery: true,
      });
      // Same window and first date as customer A (unless the day rolled over meanwhile).
      if (b.quote.firstDeliveryDate === a.quote.firstDeliveryDate) {
        expect(res.status).toBe(422);
        expect(res.body.code).toBe('SLOT_FULL');
      }
    } finally {
      await prisma.deliveryWindowTemplate.update({
        where: { id: window.id },
        data: { maxStops: window.maxStops },
      });
    }
  });

  it('enforces promotion limits per customer', async () => {
    const code = `IT${randomUUID().slice(0, 6).toUpperCase()}`;
    await admin
      .post('/v1/admin/promotions')
      .send({
        code,
        name: 'Jednom po kupcu',
        kind: 'FIXED',
        value: '50.00',
        validFrom: new Date(Date.now() - 60_000).toISOString(),
        isActive: true,
        firstOrderOnly: false,
        perCustomerLimit: 1,
      })
      .expect(201);
    const c = await customer();
    await configure(c, { pkg: 'PART_LD', durationCode: 'W1', promoCode: code });
    const quote = (await c.post('/v1/me/onboarding/quote').expect(201)).body;
    expect(quote.discountAmount).toBe('50.00');
    await checkout(c, {
      quoteId: quote.id,
      paymentMethod: 'COD',
      acceptTerms: true,
      acceptCashOnDelivery: true,
    }).expect(201);
    const again = await c.post('/v1/me/onboarding/quote').expect(422);
    expect(again.body.code).toBe('PROMOTION_INVALID');
  });
});

/** Activated (cash on delivery) customer for calendar tests. */
const activated = async (
  options: Parameters<typeof configure>[1] = { pkg: 'PART_BL', durationCode: 'W1' },
) => {
  const { c, quote } = await quoted(options);
  const res = (
    await checkout(c, {
      quoteId: quote.id,
      paymentMethod: 'COD',
      acceptTerms: true,
      acceptCashOnDelivery: true,
    }).expect(201)
  ).body;
  return { c, subscriptionId: res.order.subscriptionId as string };
};

describe('calendar, selections and cutoffs', { timeout: 30_000 }, () => {
  it('schedules days with safe defaults and lets the customer change a meal before cutoff', async () => {
    const { c, subscriptionId } = await activated();
    const calendar = (await c.get('/v1/me/calendar').expect(200)).body;
    const days = calendar.days.filter(
      (d: { subscriptionId: string }) => d.subscriptionId === subscriptionId,
    );
    expect(days).toHaveLength(5);
    expect(days[0].canEdit).toBe(true);
    expect(days[0].deliveries).toHaveLength(1);
    expect(days[0].selections.map((s: { status: string }) => s.status)).toEqual([
      'SELECTED',
      'SELECTED',
      'SELECTED',
    ]);

    const options = (await c.get(`/v1/me/consumption-days/${days[0].id}/options`).expect(200)).body;
    const lunch = options.slots.find((s: { slotCode: string }) => s.slotCode === 'LUNCH');
    const other = lunch.options.find(
      (o: { optionId: string; eligibility: { status: string } }) =>
        o.optionId !== lunch.selectedOptionId && o.eligibility.status === 'ELIGIBLE',
    );
    const changed = (
      await c
        .put(`/v1/me/meal-selections/${days[0].id}/LUNCH`, {
          menuOptionId: other.optionId,
          expectedVersion: lunch.selectionVersion,
        })
        .expect(200)
    ).body;
    const after = changed.slots.find((s: { slotCode: string }) => s.slotCode === 'LUNCH');
    expect(after.selectedOptionId).toBe(other.optionId);
    // A stale version loses: no silent overwrite.
    const stale = await c
      .put(`/v1/me/meal-selections/${days[0].id}/LUNCH`, {
        menuOptionId: lunch.selectedOptionId,
        expectedVersion: lunch.selectionVersion,
      })
      .expect(409);
    expect(stale.body.code).toBe('VERSION_CONFLICT');
  });

  it('serves two different snacks, each from either list of the day (ADR 041)', async () => {
    const c = await customer();
    // A street of its own: the trial day is once per address and the database keeps old orders.
    await prisma.customerAddress.update({
      where: { id: c.addressId },
      data: { street: `Probna ${randomUUID().slice(0, 8)}` },
    });
    await configure(c, { pkg: 'COMPLETE', durationCode: 'TRIAL1' });
    const quote = (await c.post('/v1/me/onboarding/quote').expect(201)).body;
    await checkout(c, {
      quoteId: quote.id,
      paymentMethod: 'COD',
      acceptTerms: true,
      acceptCashOnDelivery: true,
    }).expect(201);
    const day = (await c.get('/v1/me/calendar').expect(200)).body.days[0];
    type TSlot = {
      slotCode: string;
      mealCategory: string;
      selectedOptionId: string;
      selectionVersion: number;
      options: { optionId: string; items: { recipeSlug: string }[] }[];
    };
    const load = async () =>
      (
        (await c.get(`/v1/me/consumption-days/${day.id}/options`).expect(200)).body.slots as TSlot[]
      ).filter((s) => s.mealCategory === 'SNACK');
    const dish = (s: TSlot, id = s.selectedOptionId) =>
      s.options
        .find((o) => o.optionId === id)!
        .items.map((i) => i.recipeSlug)
        .join('+');
    const [first, second] = (await load()) as [TSlot, TSlot];
    const ids = (s: TSlot) => s.options.map((o) => o.optionId).sort();
    expect(ids(first)).toEqual(ids(second));
    expect(dish(first)).not.toBe(dish(second));
    const put = (s: TSlot, menuOptionId: string) =>
      c.put(`/v1/me/meal-selections/${day.id}/${s.slotCode}`, {
        menuOptionId,
        expectedVersion: s.selectionVersion,
      });
    // The other snack's dish cannot be taken twice; any third one can, also from the other list.
    const twice = await put(first, second.selectedOptionId).expect(422);
    expect(twice.body.message).toContain('druga užina');
    const own = new Set(
      (
        await prisma.menuOption.findMany({
          where: { id: { in: ids(first) }, mealSlot: { code: first.slotCode } },
        })
      ).map((o) => o.id),
    );
    const third = first.options.find(
      (o) => !own.has(o.optionId) && dish(first, o.optionId) !== dish(second),
    )!;
    await put(first, third.optionId).expect(200);
    expect((await load())[0]!.selectedOptionId).toBe(third.optionId);
    // The check that runs before the kitchen locks the day keeps the choice.
    await c.get('/v1/me/calendar').expect(200);
    const row = await prisma.mealSelection.findFirstOrThrow({
      where: { consumptionDayId: day.id, mealSlot: { code: first.slotCode }, component: 0 },
    });
    expect(row).toMatchObject({ status: 'SELECTED', menuOptionId: third.optionId });
  });

  it('a combined meal is one choice for the customer and one row per recipe for the kitchen', async () => {
    const { c, subscriptionId } = await activated();
    const day = await prisma.consumptionDay.findFirstOrThrow({
      where: { subscriptionId },
      orderBy: { localDate: 'asc' },
    });
    const lunchSlot = await prisma.mealSlot.findUniqueOrThrow({ where: { code: 'LUNCH' } });
    const lead = await prisma.mealSelection.findFirstOrThrow({
      where: { consumptionDayId: day.id, mealSlotId: lunchSlot.id, component: 0 },
    });
    const [a, b] = await prisma.recipeVersion.findMany({
      where: {
        status: 'APPROVED',
        recipe: { slug: { in: ['demo-kinoa-salata', 'demo-banana-orasi'] } },
      },
      orderBy: { recipe: { slug: 'asc' } },
    });
    const schedule = app.get(ScheduleService);
    const write = (ids: string[]) =>
      prisma.$transaction((tx) =>
        schedule.writeSlot(tx, {
          consumptionDayId: day.id,
          mealSlotId: lunchSlot.id,
          quantity: lead.quantity,
          portionTier: lead.portionTier,
          status: 'SELECTED',
          source: 'STAFF',
          menuOptionId: lead.menuOptionId,
          recipeVersionIds: ids,
          reason: null,
        }),
      );
    await write([a!.id, b!.id]);
    let rows = await prisma.mealSelection.findMany({
      where: { consumptionDayId: day.id, mealSlotId: lunchSlot.id },
      orderBy: { component: 'asc' },
    });
    expect(rows.map((r) => [r.component, r.recipeVersionId, r.status])).toEqual([
      [0, a!.id, 'SELECTED'],
      [1, b!.id, 'SELECTED'],
    ]);
    // The customer still sees one lunch.
    const calendar = (await c.get('/v1/me/calendar').expect(200)).body;
    const shown = calendar.days.find((d: { id: string }) => d.id === day.id);
    expect(
      shown.selections.filter((s: { slotCode: string }) => s.slotCode === 'LUNCH'),
    ).toHaveLength(1);
    // Back to a single recipe: the extra row goes.
    await write([b!.id]);
    rows = await prisma.mealSelection.findMany({
      where: { consumptionDayId: day.id, mealSlotId: lunchSlot.id },
    });
    expect(rows.map((r) => [r.component, r.recipeVersionId])).toEqual([[0, b!.id]]);
  });

  it('refuses unsafe meals and every change after the cutoff', async () => {
    const { c } = await activated();
    await c
      .put('/v1/me/onboarding/steps/allergens', {
        declaration: 'DECLARED',
        allergenCodes: ['MILK'],
        acceptAllergenPolicy: true,
      })
      .expect(200);
    const calendar = (await c.get('/v1/me/calendar').expect(200)).body;
    const day = calendar.days[0];
    const options = (await c.get(`/v1/me/consumption-days/${day.id}/options`).expect(200)).body;
    const breakfast = options.slots.find((s: { slotCode: string }) => s.slotCode === 'BREAKFAST');
    const milky = breakfast.options.find(
      (o: { eligibility: { status: string } }) => o.eligibility.status === 'NOT_ELIGIBLE',
    );
    const unsafe = await c
      .put(`/v1/me/meal-selections/${day.id}/BREAKFAST`, {
        menuOptionId: milky.optionId,
        expectedVersion: breakfast.selectionVersion,
      })
      .expect(422);
    expect(unsafe.body.code).toBe('ALLERGEN_RESTRICTION');

    await prisma.consumptionDay.update({
      where: { id: day.id },
      data: {
        selectionCutoffAt: new Date(Date.now() - 1000),
        skipCutoffAt: new Date(Date.now() - 1000),
      },
    });
    const late = await c
      .put(`/v1/me/meal-selections/${day.id}/LUNCH`, {
        menuOptionId: milky.optionId,
        expectedVersion: 1,
      })
      .expect(409);
    expect(late.body.code).toBe('CUTOFF_PASSED');
    expect((await c.post(`/v1/me/consumption-days/${day.id}/skip`).expect(409)).body.code).toBe(
      'CUTOFF_PASSED',
    );
    // The controlled path: a change request staff can approve.
    const cr = (
      await c
        .post('/v1/me/change-requests', {
          category: 'SKIP_DAY',
          consumptionDayId: day.id,
          message: 'Putujem',
        })
        .expect(201)
    ).body;
    expect(cr.status).toBe('PENDING_REVIEW');
    const decided = (
      await admin
        .post(`/v1/admin/change-requests/${cr.id}/decision`)
        .send({ decision: 'APPROVE', reason: 'Odobreno' })
        .expect(200)
    ).body;
    expect(decided.status).toBe('APPROVED');
    const skipped = await prisma.consumptionDay.findUniqueOrThrow({ where: { id: day.id } });
    expect(skipped.status).toBe('SKIPPED');
    expect(await balance(skipped.subscriptionId)).toBe(0);
    expect(
      await prisma.consumptionDay.count({
        where: { subscriptionId: skipped.subscriptionId, status: 'SCHEDULED' },
      }),
    ).toBe(5);
  });

  it('skips and restores a day without losing or double-counting entitlements', async () => {
    const { c, subscriptionId } = await activated();
    const days = (await c.get('/v1/me/calendar').expect(200)).body.days;
    const target = days[1];
    await c.post(`/v1/me/consumption-days/${target.id}/skip`).expect(200);
    const afterSkip = await prisma.consumptionDay.findMany({
      where: { subscriptionId },
      orderBy: { localDate: 'asc' },
    });
    expect(afterSkip.filter((d) => d.status === 'SCHEDULED')).toHaveLength(5);
    expect(afterSkip.find((d) => d.id === target.id)!.status).toBe('SKIPPED');
    expect(await balance(subscriptionId)).toBe(0);

    await c.post(`/v1/me/consumption-days/${target.id}/unskip`).expect(200);
    const afterUnskip = await prisma.consumptionDay.findMany({
      where: { subscriptionId },
      orderBy: { localDate: 'asc' },
    });
    expect(afterUnskip.filter((d) => d.status === 'SCHEDULED').map((d) => d.id)).toContain(
      target.id,
    );
    expect(afterUnskip.filter((d) => d.status === 'SCHEDULED')).toHaveLength(5);
    expect(afterUnskip.filter((d) => d.status === 'CANCELLED')).toHaveLength(1);
    expect(await balance(subscriptionId)).toBe(0);

    // The database refuses to reserve more days than were purchased.
    await expect(
      prisma.entitlementEntry.create({
        data: { subscriptionId, type: 'RESERVE', quantity: -1, consumptionDayId: target.id },
      }),
    ).rejects.toThrow();
  });

  it('locks due days at cutoff and flags locked meals after an allergen change (Workflow E)', async () => {
    const { c, subscriptionId } = await activated();
    const first = await prisma.consumptionDay.findFirstOrThrow({
      where: { subscriptionId },
      orderBy: { localDate: 'asc' },
    });
    await prisma.consumptionDay.update({
      where: { id: first.id },
      data: { selectionCutoffAt: new Date(Date.now() - 1000) },
    });
    expect(await jobs.lockDueDays()).toBeGreaterThanOrEqual(1);
    const locked = await prisma.consumptionDay.findUniqueOrThrow({
      where: { id: first.id },
      include: { selections: true },
    });
    expect(locked.status).toBe('LOCKED');
    expect(locked.selections.every((s) => s.status !== 'PENDING_MENU')).toBe(true);

    // Breakfasts on the demo menu contain milk; the customer now declares a milk allergy.
    await c
      .put('/v1/me/onboarding/steps/allergens', {
        declaration: 'DECLARED',
        allergenCodes: ['MILK'],
        acceptAllergenPolicy: true,
      })
      .expect(200);
    const lockedBreakfast = await prisma.mealSelection.findFirstOrThrow({
      where: { consumptionDayId: first.id, mealSlot: { code: 'BREAKFAST' } },
    });
    expect(lockedBreakfast.status).toBe('SAFETY_REVIEW');
    expect(
      await prisma.changeRequest.count({
        where: { consumptionDayId: first.id, category: 'SAFETY_REVIEW', status: 'PENDING_REVIEW' },
      }),
    ).toBe(1);
    const editable = await prisma.mealSelection.findMany({
      where: {
        mealSlot: { code: 'BREAKFAST' },
        consumptionDay: { subscriptionId, status: 'SCHEDULED' },
      },
    });
    expect(editable.every((s) => s.status === 'ACTION_REQUIRED')).toBe(true);
    const overview = (await c.get('/v1/me/overview').expect(200)).body;
    expect(overview.actionRequired).toBeGreaterThan(0);
  });

  it('keeps every customer to their own orders and days', async () => {
    const a = await activated();
    const day = await prisma.consumptionDay.findFirstOrThrow({
      where: { subscriptionId: a.subscriptionId },
    });
    const order = await prisma.subscription.findUniqueOrThrow({ where: { id: a.subscriptionId } });
    const b = await customer();
    await b.get(`/v1/checkouts/${order.orderId}`).expect(404);
    await b.get(`/v1/me/consumption-days/${day.id}/options`).expect(404);
    await b.post(`/v1/me/consumption-days/${day.id}/skip`).expect(404);
    await b
      .put(`/v1/me/meal-selections/${day.id}/LUNCH`, {
        menuOptionId: randomUUID(),
        expectedVersion: 1,
      })
      .expect(404);
    expect((await b.get('/v1/me/calendar').expect(200)).body.days).toEqual([]);
  });
});
