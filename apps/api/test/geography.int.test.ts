import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Prisma } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { streetKey } from '../src/modules/geography/address-text.js';
import { createTestApp } from './helpers.js';
import { createVerifiedCustomer } from './int-helpers.js';

let app: INestApplication;
let prisma: PrismaService;
const server = () => app.getHttpServer();

// A synthetic zone far from any real city so it cannot overlap seeded data.
const INSIDE = { lat: 10.5, lng: 10.5 };
const OUTSIDE = { lat: 11.5, lng: 11.5 };

const address = (coords: { lat: number; lng: number }) => ({
  street: 'Test ulica',
  houseNumber: '1',
  postalCode: '34000',
  locationSource: 'USER_PINNED',
  ...coords,
});

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  const d = (n: number) => new Prisma.Decimal(n);
  const city = await prisma.city.upsert({
    where: { slug: 'int-test-city' },
    update: { isActive: true },
    create: {
      name: 'Integracioni grad',
      slug: 'int-test-city',
      code: 'ITC',
      isActive: true,
      centerLat: d(10.5),
      centerLng: d(10.5),
    },
  });
  const area =
    (await prisma.serviceArea.findFirst({ where: { cityId: city.id } })) ??
    (await prisma.serviceArea.create({
      data: { cityId: city.id, name: 'Test oblast', status: 'ACTIVE' },
    }));
  if (!(await prisma.deliveryZone.findFirst({ where: { serviceAreaId: area.id } }))) {
    await prisma.deliveryZone.create({
      data: {
        serviceAreaId: area.id,
        name: 'Test zona',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [10, 10],
              [11, 10],
              [11, 11],
              [10, 11],
              [10, 10],
            ],
          ],
        },
        minLat: d(10),
        maxLat: d(11),
        minLng: d(10),
        maxLng: d(11),
      },
    });
  }
});
afterAll(async () => app?.close());

describe('serviceability', () => {
  it('answers inside and outside an active zone', async () => {
    const inside = await request(server())
      .get('/v1/public/serviceability')
      .query(INSIDE)
      .expect(200);
    expect(inside.body).toMatchObject({
      serviceable: true,
      zoneName: 'Test zona',
      surcharge: '0.00',
    });
    const outside = await request(server())
      .get('/v1/public/serviceability')
      .query(OUTSIDE)
      .expect(200);
    expect(outside.body).toEqual({ serviceable: false });
  });

  it('publishes the outlines of active zones, without their internal names', async () => {
    const res = await request(server())
      .get('/v1/public/delivery-zones')
      .query({ city: 'int-test-city' })
      .expect(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(Object.keys(res.body[0])).toEqual(['geometry', 'surcharge']);
    expect(res.body[0].surcharge).toBe('0.00');
    expect(res.body[0].geometry.type).toBe('Polygon');
  });

  it('ignores zones of paused service areas', async () => {
    const area = await prisma.serviceArea.findFirstOrThrow({
      where: { city: { slug: 'int-test-city' } },
    });
    await prisma.serviceArea.update({ where: { id: area.id }, data: { status: 'PAUSED' } });
    try {
      const outlines = await request(server())
        .get('/v1/public/delivery-zones')
        .query({ city: 'int-test-city' })
        .expect(200);
      expect(outlines.body).toEqual([]);
      const res = await request(server())
        .get('/v1/public/serviceability')
        .query(INSIDE)
        .expect(200);
      expect(res.body.serviceable).toBe(false);
    } finally {
      await prisma.serviceArea.update({ where: { id: area.id }, data: { status: 'ACTIVE' } });
    }
  });

  it('validates coordinates', async () => {
    await request(server())
      .get('/v1/public/serviceability')
      .query({ lat: 120, lng: 10 })
      .expect(422);
  });
});

describe('customer addresses', () => {
  it('blocks addresses outside the delivery area', async () => {
    const { accessToken } = await createVerifiedCustomer(app);
    const res = await request(server())
      .post('/v1/me/addresses')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(address(OUTSIDE))
      .expect(422);
    expect(res.body.code).toBe('ADDRESS_NOT_SERVICEABLE');
  });

  it('saves serviceable addresses with coverage and a single default', async () => {
    const { accessToken } = await createVerifiedCustomer(app);
    const auth = { Authorization: `Bearer ${accessToken}` };
    const first = await request(server())
      .post('/v1/me/addresses')
      .set(auth)
      .send(address(INSIDE))
      .expect(201);
    expect(first.body).toMatchObject({
      isDefault: true,
      zoneName: 'Test zona',
      cityName: 'Integracioni grad',
      lat: 10.5,
    });
    const second = await request(server())
      .post('/v1/me/addresses')
      .set(auth)
      .send({ ...address(INSIDE), isDefault: true })
      .expect(201);
    const list = await request(server()).get('/v1/me/addresses').set(auth).expect(200);
    expect(
      list.body.filter((a: { isDefault: boolean }) => a.isDefault).map((a: { id: string }) => a.id),
    ).toEqual([second.body.id]);
  });

  it("isolates customers' addresses", async () => {
    const a = await createVerifiedCustomer(app);
    const b = await createVerifiedCustomer(app);
    const bAddress = await request(server())
      .post('/v1/me/addresses')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send(address(INSIDE))
      .expect(201);
    const aList = await request(server())
      .get('/v1/me/addresses')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .expect(200);
    expect(aList.body).toEqual([]);
    await request(server())
      .delete(`/v1/me/addresses/${bAddress.body.id}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .expect(404);
    await request(server())
      .patch(`/v1/me/addresses/${bAddress.body.id}`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send(address(INSIDE))
      .expect(404);
  });
});

describe('onboarding drafts', () => {
  it('progresses through profile and address steps in order', async () => {
    const { accessToken } = await createVerifiedCustomer(app);
    const auth = { Authorization: `Bearer ${accessToken}` };
    const start = await request(server()).get('/v1/me/onboarding').set(auth).expect(200);
    expect(start.body.state).toBe('PROFILE');
    // Every step is implemented since Phase 3; order is enforced by the state machine.
    expect(start.body.steps.every((s: { available: boolean }) => s.available)).toBe(true);

    const addr = await request(server())
      .post('/v1/me/addresses')
      .set(auth)
      .send(address(INSIDE))
      .expect(201);
    await request(server())
      .put('/v1/me/onboarding/steps/address')
      .set(auth)
      .send({ addressId: addr.body.id })
      .expect(409);

    const profile = await request(server())
      .put('/v1/me/onboarding/steps/profile')
      .set(auth)
      .send({ displayName: 'Ivana', phone: '0641234567' })
      .expect(200);
    expect(profile.body).toMatchObject({
      state: 'ADDRESS',
      displayName: 'Ivana',
      phoneE164: '+381641234567',
    });

    const done = await request(server())
      .put('/v1/me/onboarding/steps/address')
      .set(auth)
      .send({ addressId: addr.body.id })
      .expect(200);
    expect(done.body).toMatchObject({ state: 'PREFERENCES', addressId: addr.body.id });

    // Editing an earlier step never moves the wizard backwards.
    const edited = await request(server())
      .put('/v1/me/onboarding/steps/profile')
      .set(auth)
      .send({ displayName: 'Ivana P.' })
      .expect(200);
    expect(edited.body.state).toBe('PREFERENCES');
  });

  it('address suggestions: streets while typing, then numbers, nothing for another city', async () => {
    const city = await prisma.city.findUniqueOrThrow({ where: { slug: 'int-test-city' } });
    await prisma.cityStreet.deleteMany({ where: { cityId: city.id } });
    const at = { lat: 10.5, lng: 10.5 };
    for (const [name, numbers] of [
      ['Ćirila i Metodija', ['1']],
      ['Save Kovačevića', ['25', '2', '25a']],
    ] as const)
      await prisma.cityStreet.create({
        data: {
          cityId: city.id,
          name,
          searchKey: streetKey(name),
          ...at,
          houses: {
            create: numbers.map((number) => ({ number, sortNumber: parseInt(number, 10), ...at })),
          },
        },
      });
    const search = (query: object) =>
      request(server()).get('/v1/public/address-search').query(query);
    const found = async (query: string) =>
      (await search({ city: 'int-test-city', query }).expect(200)).body.map(
        (a: { street: string; houseNumber: string | null }) =>
          [a.street, a.houseNumber].filter(Boolean).join(' '),
      );
    expect(await found('kov')).toEqual(['Save Kovačevića']);
    expect(await found('save kovacevica 25')).toEqual([
      'Save Kovačevića 25',
      'Save Kovačevića 25a',
    ]);
    // An unknown number still leads to the street.
    expect(await found('save kovacevica 99')).toEqual(['Save Kovačevića']);
    expect(await found('nema je')).toEqual([]);
    expect((await search({ city: 'nema-ga', query: 'save' }).expect(200)).body).toEqual([]);
    await search({ city: 'int-test-city', query: ' a ' }).expect(422);
  });
});
