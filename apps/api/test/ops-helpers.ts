import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { expect } from 'vitest';
import { Clock } from '../src/common/time/clock.js';
import {
  addDays,
  fromDbDate,
  localDateOf,
  localTimeToInstant,
  toDbDate,
  type TLocalDate,
} from '../src/common/time/local-date.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { createStaff, WEB_ORIGIN } from './int-helpers.js';
import { planHelpers } from './plan-helpers.js';

export type TStaff = {
  get: (u: string) => request.Test;
  post: (u: string, body?: object) => request.Test;
  put: (u: string, body: object) => request.Test;
  patch: (u: string, body: object) => request.Test;
};

/**
 * Operations helpers shared by the kitchen (Phase 5) and delivery (Phase 6) suites. The test
 * database persists between runs, so meal days are moved to fresh far-future dates: no plan
 * exists there and no earlier lot is still valid.
 */
export const opsHelpers = (getApp: () => INestApplication) => {
  const prisma = () => getApp().get(PrismaService);
  const { customer, configure } = planHelpers(getApp);
  const kitchenId = async () =>
    (await prisma().kitchen.findFirstOrThrow({ where: { name: 'DEMO kuhinja' } })).id;

  const staff = async (roles: string[]): Promise<TStaff & { userId: string }> => {
    const { agent, email } = await createStaff(getApp(), roles);
    const user = await prisma().user.findUniqueOrThrow({ where: { email } });
    return {
      userId: user.id,
      get: (u) => agent.get(u).set('x-fp-client', 'admin'),
      post: (u, body = {}) =>
        agent.post(u).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN).send(body),
      put: (u, body) =>
        agent.put(u).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN).send(body),
      patch: (u, body) =>
        agent.patch(u).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN).send(body),
    };
  };

  /**
   * Activated customer (default: 5-day lunch plan, cash on delivery). CARD pays through the
   * development provider's signed webhook, exactly like the hosted page.
   */
  const activated = async (
    allergens: string[] = [],
    options: {
      method?: 'COD' | 'CARD';
      pkg?: string;
      durationCode?: string;
      mode?: 'DAILY' | 'EVERY_TWO_DAYS';
    } = {},
  ) => {
    const c = await customer();
    await configure(c, {
      pkg: options.pkg ?? 'PART_LD',
      durationCode: options.durationCode ?? 'W1',
      mode: options.mode,
      allergens,
    });
    const quote = (await c.post('/v1/me/onboarding/quote').expect(201)).body;
    const method = options.method ?? 'COD';
    const res = (
      await c
        .post('/v1/checkouts', {
          quoteId: quote.id,
          paymentMethod: method,
          acceptTerms: true,
          ...(method === 'COD' ? { acceptCashOnDelivery: true } : {}),
        })
        .set('Idempotency-Key', randomUUID())
        .expect(201)
    ).body;
    if (method === 'CARD') {
      const intentId = new URL(res.payment.redirectUrl).searchParams.get('intent')!;
      await request(getApp().getHttpServer())
        .post(`/v1/dev/payments/${intentId}/complete`)
        .send({ outcome: 'SUCCESS' })
        .expect(200);
      const order = await prisma().order.findUniqueOrThrow({
        where: { id: res.order.id },
        include: { subscription: true },
      });
      return { c, subscriptionId: order.subscription!.id, orderId: order.id as string };
    }
    return {
      c,
      subscriptionId: res.order.subscriptionId as string,
      orderId: res.order.id as string,
    };
  };

  /** A consumption date no lot reaches and no plan uses (moves forward each run). */
  const freshDate = async (span = 1): Promise<TLocalDate> => {
    const k = await kitchenId();
    const latest = await prisma().stockLot.aggregate({
      where: { kitchenId: k },
      _max: { expiryDate: true },
    });
    const plan = await prisma().productionPlan.aggregate({
      where: { kitchenId: k },
      _max: { productionDate: true },
    });
    const shipment = await prisma().deliveryBatch.aggregate({ _max: { dispatchDate: true } });
    // Days moved by earlier tests (some deliberately left unresolved) must not share the date.
    const day = await prisma().consumptionDay.aggregate({ _max: { localDate: true } });
    const floor = addDays(localDateOf(new Date()), 400);
    const candidates = [
      floor,
      latest._max.expiryDate,
      plan._max.productionDate,
      shipment._max.dispatchDate,
      day._max.localDate,
    ]
      .map((d) => (typeof d === 'string' ? d : d ? fromDbDate(d) : floor))
      .sort();
    return addDays(candidates[candidates.length - 1]!, 5 + span + Math.floor(Math.random() * 20));
  };

  /**
   * Moves the subscription's `index`-th scheduled day (date order) to `date` and locks it, as
   * the cutoff job would; returns the dispatch (delivery) date of its window.
   */
  const moveDay = async (subscriptionId: string, date: TLocalDate, index = 0) => {
    const days = await prisma().consumptionDay.findMany({
      where: { subscriptionId, status: { in: ['SCHEDULED', 'LOCKED'] } },
      orderBy: { localDate: 'asc' },
      include: { selections: true },
    });
    const day = days[index]!;
    expect(day.selections.every((s) => s.status === 'SELECTED' && s.recipeVersionId)).toBe(true);
    await prisma().consumptionDay.update({
      where: { id: day.id },
      data: { localDate: toDbDate(date), status: 'LOCKED', lockedAt: new Date() },
    });
    const sub = await prisma().subscription.findUniqueOrThrow({ where: { id: subscriptionId } });
    const windowId = Object.values(sub.windows as Record<string, string>)[0]!;
    const window = await prisma().deliveryWindowTemplate.findUniqueOrThrow({
      where: { id: windowId },
    });
    return { dayId: day.id, dispatch: addDays(date, window.dayOffset), window };
  };

  const setClock = (date: TLocalDate, minute: number) => {
    getApp().get(Clock).now = () => localTimeToInstant(date, minute);
  };

  /**
   * Kitchen part of a dispatch day: stock for every shortage (receipt without an order),
   * lock, produce at 18:00 on the dispatch date, QC, approve, pack and verify every box.
   */
  const produceAndPack = async (admin: TStaff, dispatch: TLocalDate) => {
    const k = await kitchenId();
    const preview = (
      await admin.get(`/v1/admin/kitchens/${k}/production/preview?date=${dispatch}`).expect(200)
    ).body;
    expect(preview.canLock).toBe(true);
    for (const n of preview.needs as {
      shortage: string;
      ingredientId: string | null;
      packagingSkuId: string | null;
      canonicalUnit: string;
    }[]) {
      if (Number(n.shortage) <= 0) continue;
      await admin
        .post(`/v1/admin/kitchens/${k}/stock-lots`, {
          ...(n.ingredientId
            ? { ingredientId: n.ingredientId }
            : { packagingSkuId: n.packagingSkuId }),
          quantity: String(Math.ceil(Number(n.shortage)) + 1),
          unit: n.canonicalUnit,
          totalNetCost: '100.00',
          lotCode: `T-${randomUUID().slice(0, 8)}`,
          expiryDate: addDays(dispatch, 4),
          reason: 'Test: hitna nabavka',
        })
        .expect(201);
    }
    const plan = (
      await admin.post('/v1/admin/production-plans', { kitchenId: k, date: dispatch }).expect(201)
    ).body;
    setClock(dispatch, 18 * 60);
    for (const b of plan.batches) {
      await admin.post(`/v1/admin/production-batches/${b.id}/start`).expect(200);
      const done = (
        await admin
          .post(`/v1/admin/production-batches/${b.id}/complete`, {
            producedPortions: b.plannedPortions,
            wastedPortions: 0,
          })
          .expect(200)
      ).body;
      for (const checkName of done.requiredChecks) {
        await admin
          .post(`/v1/admin/production-batches/${b.id}/checks`, { checkName, result: 'PASS' })
          .expect(200);
      }
      await admin.post(`/v1/admin/production-batches/${b.id}/approve`).expect(200);
      await admin.post(`/v1/admin/production-batches/${b.id}/pack`).expect(200);
    }
    const manifests = (
      await admin.get(`/v1/admin/kitchens/${k}/manifests?date=${dispatch}`).expect(200)
    ).body as { id: string; units: { code: string }[] }[];
    for (const m of manifests) {
      for (const u of m.units) {
        await admin.post(`/v1/admin/manifests/${m.id}/scan`, { code: u.code }).expect(200);
      }
    }
    return { plan, manifests };
  };

  return { kitchenId, staff, activated, freshDate, moveDay, setClock, produceAndPack };
};
