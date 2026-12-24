import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { localTimeToInstant } from '../src/common/time/local-date.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { CustomerCityService } from '../src/modules/customer-city/customer-city.service.js';
import { createTestApp } from './helpers.js';
import { createVerifiedCustomer } from './int-helpers.js';
import { opsHelpers, type TStaff } from './ops-helpers.js';
import { INSIDE_DEMO_ZONE } from './plan-helpers.js';

let app: INestApplication;
let prisma: PrismaService;
let cities: CustomerCityService;
let ops: TStaff & { userId: string };
let support: TStaff & { userId: string };
let kragujevac: string;
let other: { id: string; name: string };
const helpers = opsHelpers(() => app);
const server = () => app.getHttpServer();

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  cities = app.get(CustomerCityService);
  ops = await helpers.staff(['OPERATIONS_MANAGER']);
  support = await helpers.staff(['SUPPORT']);
  kragujevac = (await prisma.city.findUniqueOrThrow({ where: { slug: 'kragujevac' } })).id;
  const suffix = randomUUID().slice(0, 6);
  other = await prisma.city.create({
    data: {
      name: `Novi grad ${suffix}`,
      slug: `novi-${suffix}`,
      code: `N${suffix.slice(0, 5)}`,
      isActive: true,
      centerLat: '45.0',
      centerLng: '20.0',
    },
    select: { id: true, name: true },
  });
});
afterAll(async () => app?.close());

const as = (token: string) => ({
  get: (u: string) => request(server()).get(u).set('Authorization', `Bearer ${token}`),
  post: (u: string, body: object = {}) =>
    request(server()).post(u).set('Authorization', `Bearer ${token}`).send(body),
  put: (u: string, body: object) =>
    request(server()).put(u).set('Authorization', `Bearer ${token}`).send(body),
});
const address = {
  street: 'Test',
  houseNumber: '1',
  locationSource: 'USER_PINNED',
  ...INSIDE_DEMO_ZONE,
};

describe('the customer city (ADR 034)', () => {
  it('is chosen first; addresses must be in it; after the first order only a request changes it', async () => {
    const c = await createVerifiedCustomer(app);
    const me = as(c.accessToken);
    const start = (await me.get('/v1/me/city').expect(200)).body;
    expect(start).toMatchObject({ city: null, canChooseFreely: true, openRequest: null });
    expect(start.cities.map((x: { id: string }) => x.id)).toContain(kragujevac);

    // Chosen another city first: a Kragujevac address is refused.
    await me.put('/v1/me/city', { cityId: other.id }).expect(200);
    const refused = await me.post('/v1/me/addresses', address).expect(422);
    expect(refused.body.code).toBe('ADDRESS_OTHER_CITY');
    await me.put('/v1/me/city', { cityId: kragujevac }).expect(200);
    await me.post('/v1/me/addresses', address).expect(201);

    // After a plan is bought the city changes only by request.
    const a = await helpers.activated([], { pkg: 'PART_LD', durationCode: 'W1' });
    const buyer = as(a.c.accessToken);
    expect((await buyer.get('/v1/me/city').expect(200)).body.canChooseFreely).toBe(false);
    await buyer.put('/v1/me/city', { cityId: other.id }).expect(409);
  });

  it('ASAP: open days are cancelled for a refund, never rescheduled, and the city changes', async () => {
    const a = await helpers.activated([], { pkg: 'PART_LD', durationCode: 'W1' });
    const buyer = as(a.c.accessToken);
    const userId = (await buyer.get('/v1/me').expect(200)).body.id as string;
    const asked = (
      await buyer
        .post('/v1/me/city-change-requests', {
          toCityId: other.id,
          timing: 'ASAP',
          note: 'Selim se',
        })
        .expect(200)
    ).body;
    expect(asked.openRequest).toMatchObject({ status: 'PENDING', timing: 'ASAP' });
    // Renewal waits for the move.
    const renewal = (
      await buyer.get(`/v1/me/subscriptions/${a.subscriptionId}/renewal`).expect(200)
    ).body;
    expect(renewal.canRenew).toBe(false);

    const list = (await ops.get('/v1/admin/city-change-requests').expect(200)).body as {
      id: string;
      userId: string;
      futureDays: { open: number };
    }[];
    const row = list.find((r) => r.userId === userId)!;
    expect(row.futureDays.open).toBeGreaterThan(0);
    await support.post(`/v1/admin/city-change-requests/${row.id}/approve`, {}).expect(403);
    await ops.post(`/v1/admin/city-change-requests/${row.id}/approve`, {}).expect(200);

    const done = await prisma.cityChangeRequest.findUniqueOrThrow({ where: { id: row.id } });
    expect(done.cancelledDays).toBe(row.futureDays.open);
    const days = await prisma.consumptionDay.findMany({
      where: { subscriptionId: a.subscriptionId },
    });
    expect(days.filter((d) => d.status === 'CANCELLED')).toHaveLength(done.cancelledDays);
    // Released and set aside: no new day appears at the end.
    expect(days).toHaveLength(5);
    const balance = await prisma.entitlementEntry.aggregate({
      where: { subscriptionId: a.subscriptionId },
      _sum: { quantity: true },
    });
    expect(balance._sum.quantity).toBe(0);
    if (done.status === 'APPLIED') {
      expect((await buyer.get('/v1/me/city').expect(200)).body.city.id).toBe(other.id);
      const notice = await prisma.notification.findFirstOrThrow({
        where: { userId, template: 'city_changed' },
      });
      expect(notice.title).toContain(other.name);
    }
  });

  it('staff can move a customer after the plan ends; a request can be rejected or withdrawn', async () => {
    const a = await helpers.activated([], { pkg: 'PART_LD', durationCode: 'W1' });
    const userId = (await as(a.c.accessToken).get('/v1/me').expect(200)).body.id as string;
    const moved = (
      await ops
        .put(`/v1/admin/customers/${userId}/city`, {
          toCityId: other.id,
          timing: 'AFTER_PLAN',
          reason: 'Kupac se seli posle paketa',
        })
        .expect(200)
    ).body;
    expect(moved.openRequest).toMatchObject({ status: 'SCHEDULED', byStaff: true });
    expect(moved.openRequest.applyOn > moved.futureDays.lastDate).toBe(true);
    expect(moved.city.id).toBe(kragujevac);

    // On the first day after the plan the move happens.
    expect(
      await cities.applyDue(localTimeToInstant(moved.openRequest.applyOn, 8 * 60)),
    ).toBeGreaterThanOrEqual(1);
    expect((await ops.get(`/v1/admin/customers/${userId}/city`).expect(200)).body.city.id).toBe(
      other.id,
    );

    const b = await createVerifiedCustomer(app);
    const me = as(b.accessToken);
    await me.put('/v1/me/city', { cityId: kragujevac }).expect(200);
    await prisma.customerProfile.update({
      where: { userId: b.userId },
      data: { cityId: kragujevac },
    });
    // No order yet, but a request is still allowed (e.g. after a move).
    const req = (
      await me
        .post('/v1/me/city-change-requests', { toCityId: other.id, timing: 'ASAP' })
        .expect(200)
    ).body.openRequest;
    await me
      .post('/v1/me/city-change-requests', { toCityId: other.id, timing: 'ASAP' })
      .expect(409);
    await ops
      .post(`/v1/admin/city-change-requests/${req.id}/reject`, {
        reason: 'Tamo još ne dostavljamo.',
      })
      .expect(200);
    const rejected = await prisma.notification.findFirstOrThrow({
      where: { userId: b.userId, template: 'city_change_rejected' },
    });
    expect(rejected.body).toBe('Tamo još ne dostavljamo.');
    const again = (
      await me
        .post('/v1/me/city-change-requests', { toCityId: other.id, timing: 'ASAP' })
        .expect(200)
    ).body.openRequest;
    await me.post(`/v1/me/city-change-requests/${again.id}/withdraw`).expect(200);
    expect((await me.get('/v1/me/city').expect(200)).body.openRequest).toBeNull();
  });
});
