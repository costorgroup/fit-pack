import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, fromDbDate, localDateOf } from '../src/common/time/local-date.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './helpers.js';
import { createVerifiedCustomer } from './int-helpers.js';
import { opsHelpers, type TStaff } from './ops-helpers.js';
import { planHelpers } from './plan-helpers.js';

/**
 * Phase 8 exit check (spec §20.4 #9, ADR 014): a second city and kitchens are configured only
 * through admin APIs — no code, no seed — and customers there order, are planned per kitchen,
 * and spill over to the next kitchen when the first is full. Each run uses a fresh city at a
 * random spot so earlier runs' zones never overlap it.
 */
let app: INestApplication;
let prisma: PrismaService;
let admin: TStaff;
const ops = opsHelpers(() => app);
const { configure } = planHelpers(() => app);

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  admin = await ops.staff(['SUPER_ADMIN']);
});
afterAll(async () => app?.close());

const square = (lat: number, lng: number, d: number) => ({
  type: 'Polygon',
  coordinates: [
    [
      [lng - d, lat - d],
      [lng + d, lat - d],
      [lng + d, lat + d],
      [lng - d, lat + d],
      [lng - d, lat - d],
    ],
  ],
});

type TOverview = {
  cities: {
    id: string;
    slug: string;
    serviceAreas: { id: string; name: string; zones: { id: string }[] }[];
  }[];
  kitchens: { id: string; name: string; cityId: string; safetyStatus: string }[];
};

/** Everything a kitchen needs before it may cook: safety matrix, validations, cutoffs, menu… */
const prepareKitchen = async (kitchenId: string, tag: string) => {
  const demo = await prisma.kitchen.findFirstOrThrow({ where: { name: 'DEMO kuhinja' } });
  const controls = await prisma.kitchenAllergenCapability.findMany({
    where: { kitchenId: demo.id },
    include: { allergen: true },
  });
  // An explicit decision for every allergen; unknown ones are the safe NOT_CONTROLLED.
  for (const a of await prisma.allergen.findMany({ where: { isActive: true } })) {
    await admin
      .put(`/v1/admin/kitchens/${kitchenId}/allergen-controls`, {
        allergenCode: a.code,
        control: controls.find((c) => c.allergenId === a.id)?.control ?? 'NOT_CONTROLLED',
        evidence: `Test ${tag}: procedura alergena`,
      })
      .expect(200);
  }
  const recipes = await prisma.recipeVersion.findMany({
    where: {
      status: 'APPROVED',
      recipe: { slug: { in: ['demo-piletina-kinoa-avokado', 'demo-kinoa-salata'] } },
    },
  });
  for (const r of recipes) {
    await admin
      .post(`/v1/admin/kitchens/${kitchenId}/recipe-validations`, {
        recipeVersionId: r.id,
        validatedHoldingHours: 48,
        evidence: `Test ${tag}: validacija čuvanja`,
      })
      .expect(201);
  }
  for (const [operation, leadDays, localMinute] of [
    ['MEAL_SELECTION', 2, 840],
    ['SKIP_DAY', 2, 840],
    ['DELIVERY_WINDOW_CHANGE', 1, 720],
    ['ADDRESS_CHANGE', 1, 720],
  ] as const) {
    await admin
      .post(`/v1/admin/kitchens/${kitchenId}/cutoff-policies`, {
        operation,
        leadDays,
        localMinute,
      })
      .expect(201);
  }
  await admin
    .post(`/v1/admin/kitchens/${kitchenId}/cost-assumptions`, {
      effectiveFrom: new Date().toISOString(),
      laborPerMeal: '55.00',
      energyPerMeal: '9.00',
      packingPerMeal: '12.00',
      deliveryCostPerDrop: '160.00',
      paymentFeePercent: '2.00',
      wasteAllowancePercent: '5.00',
      overheadPerMeal: '40.00',
      minContributionMarginPercent: '25.00',
    })
    .expect(201);
  await admin
    .post(`/v1/admin/kitchens/${kitchenId}/storage-locations`, {
      code: `FR-${tag}`,
      name: 'Frižider 1',
      minTempC: '0.0',
      maxTempC: '4.0',
    })
    .expect(201);
  const van = (
    await admin
      .post(`/v1/admin/kitchens/${kitchenId}/vehicles`, {
        code: `KV-${tag}-${randomUUID().slice(0, 4).toUpperCase()}`,
        name: 'Rashlađeni kombi',
        capacityParcels: 80,
        refrigerated: true,
        maxTempC: '5.0',
      })
      .expect(201)
  ).body;
  const driver = await ops.staff(['DRIVER']);
  await admin
    .put(`/v1/admin/kitchens/${kitchenId}/drivers/${driver.userId}`, {
      isActive: true,
      ...(van.id ? { defaultVehicleId: van.id } : {}),
    })
    .expect(200);

  // A one-day LUNCH rotation from today that repeats: both dishes every day (ADR 025).
  const today = localDateOf(new Date());
  const cycle = (
    await admin
      .post('/v1/admin/menus', { kitchenId, name: `Meni ${tag}`, lengthDays: 1 })
      .expect(201)
  ).body;
  const lunch = await prisma.mealSlot.findUniqueOrThrow({ where: { code: 'LUNCH' } });
  for (const [i, r] of recipes.entries()) {
    await admin
      .post(`/v1/admin/menus/${cycle.id}/options`, {
        menuDayId: cycle.days[0].id,
        mealSlotId: lunch.id,
        recipeVersionIds: [r.id],
        portionTiers: ['STANDARD', 'KCAL_1300', 'KCAL_1600', 'KCAL_2000', 'KCAL_2600', 'KCAL_3000'],
        defaultPriority: (i + 1) * 10,
      })
      .expect(201);
  }
  await admin.post(`/v1/admin/menus/${cycle.id}/publish`, { startDate: today }).expect(200);
};

/** A verified customer with an address at the point, through the wizard up to the quote. */
const wizardAt = async (lat: number, lng: number, complete = true) => {
  const c0 = await createVerifiedCustomer(app);
  const as = (r: request.Test) => r.set('Authorization', `Bearer ${c0.accessToken}`);
  const get = (url: string) => as(request(app.getHttpServer()).get(url));
  const post = (url: string, body: object = {}) =>
    as(request(app.getHttpServer()).post(url)).send(body);
  const put = (url: string, body: object) => as(request(app.getHttpServer()).put(url)).send(body);
  await put('/v1/me/onboarding/steps/profile', { displayName: 'Marko' }).expect(200);
  const address = await post('/v1/me/addresses', {
    street: 'Omladinska',
    houseNumber: '7',
    locationSource: 'USER_PINNED',
    lat,
    lng,
  }).expect(201);
  await put('/v1/me/onboarding/steps/address', { addressId: address.body.id }).expect(200);
  const c = { ...c0, get, post, put, addressId: address.body.id as string };
  if (complete) await configure(c, { pkg: 'PART_LD', durationCode: 'W1' });
  return c;
};

/** Wizard, quote and cash-on-delivery checkout; returns the activated plan with its days. */
const orderAt = async (lat: number, lng: number) => {
  const c = await wizardAt(lat, lng);
  const quote = (await c.post('/v1/me/onboarding/quote').expect(201)).body;
  const checkout = (
    await c
      .post('/v1/checkouts', {
        quoteId: quote.id,
        paymentMethod: 'COD',
        acceptTerms: true,
        acceptCashOnDelivery: true,
      })
      .set('Idempotency-Key', randomUUID())
      .expect(201)
  ).body;
  const sub = await prisma.subscription.findUniqueOrThrow({
    where: { id: checkout.order.subscriptionId },
    include: { days: { orderBy: { localDate: 'asc' } } },
  });
  return { c, quote, sub };
};

describe('second city through admin settings (Phase 8 exit check)', () => {
  it('launches a city and two kitchens without code; demand splits by capacity', async () => {
    const tag = randomUUID().slice(0, 5).toUpperCase();
    const letters = Array.from({ length: 4 }, () =>
      String.fromCharCode(65 + Math.floor(Math.random() * 26)),
    ).join('');
    // A random spot far from Kragujevac and from earlier runs.
    const lat = 30 + Math.random() * 15;
    const lng = -20 + Math.random() * 15;

    // Geography permissions: finance cannot change cities.
    const finance = await ops.staff(['FINANCE']);
    await finance
      .post('/v1/admin/cities', { name: 'X', slug: 'x', code: 'X', centerLat: lat, centerLng: lng })
      .expect(403);

    // 1. City, service area, zone (GeoJSON), kitchen with capacity.
    let geo: TOverview = (
      await admin
        .post('/v1/admin/cities', {
          name: `Kraljevo ${tag}`,
          slug: `kraljevo-${tag.toLowerCase()}`,
          code: `KV${letters}`,
          centerLat: lat,
          centerLng: lng,
        })
        .expect(201)
    ).body;
    const city = geo.cities.find((c) => c.slug === `kraljevo-${tag.toLowerCase()}`)!;
    geo = (
      await admin
        .post('/v1/admin/geography/service-areas', {
          cityId: city.id,
          name: `Kraljevo centar ${tag}`,
        })
        .expect(201)
    ).body;
    const area = geo.cities.find((c) => c.id === city.id)!.serviceAreas[0]!;
    // Invalid geometry is refused with a field error.
    const bad = await admin
      .post('/v1/admin/geography/zones', {
        serviceAreaId: area.id,
        name: 'Loša zona',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [1, 1],
            ],
          ],
        },
        priority: 10,
        isActive: true,
      })
      .expect(422);
    expect(bad.body.fieldErrors.geometry).toBeDefined();
    await admin
      .post('/v1/admin/geography/zones', {
        serviceAreaId: area.id,
        name: 'Centar',
        geometry: square(lat, lng, 0.05),
        priority: 10,
        isActive: true,
      })
      .expect(201);
    // An area without a kitchen cannot go live.
    await admin
      .put(`/v1/admin/geography/service-areas/${area.id}`, { name: area.name, status: 'ACTIVE' })
      .expect(409);

    geo = (
      await admin
        .post('/v1/admin/geography/kitchens', {
          cityId: city.id,
          name: `Kuhinja Kraljevo A ${tag}`,
          addressLine: 'Industrijska 1',
          lat,
          lng,
          isActive: true,
          dailyCapacityPortions: 3,
        })
        .expect(201)
    ).body;
    const kitchenA = geo.kitchens.find((k) => k.name === `Kuhinja Kraljevo A ${tag}`)!;
    expect(kitchenA.safetyStatus).not.toBe('APPROVED');
    await admin
      .put(`/v1/admin/geography/kitchens/${kitchenA.id}/service-areas`, {
        links: [{ serviceAreaId: area.id, priority: 10 }],
      })
      .expect(200);
    // A kitchen cannot serve another city's area.
    const demoArea = await prisma.serviceArea.findFirstOrThrow({
      where: { name: 'Kragujevac — centar (DEMO)' },
    });
    await admin
      .put(`/v1/admin/geography/kitchens/${kitchenA.id}/service-areas`, {
        links: [{ serviceAreaId: demoArea.id, priority: 10 }],
      })
      .expect(422);

    // The city cannot launch yet; the checklist says why.
    let launch = (await admin.get(`/v1/admin/cities/${city.id}/launch-checklist`).expect(200)).body;
    expect(launch.ready).toBe(false);
    await admin
      .put(`/v1/admin/cities/${city.id}`, {
        name: city.slug,
        isActive: true,
        centerLat: lat,
        centerLng: lng,
      })
      .expect(409);

    // 2. Delivery mode, period and window for the area.
    await admin
      .put(`/v1/admin/service-areas/${area.id}/delivery-modes/DAILY`, {
        isEnabled: true,
        minHoldingHours: 30,
        orderLeadHours: 36,
        description: 'Jedna dostava uveče za sledeći dan.',
        storageNote: 'Odmah u frižider (0–4 °C).',
      })
      .expect(200);
    const lunch = await prisma.mealSlot.findUniqueOrThrow({ where: { code: 'LUNCH' } });
    await admin
      .post(`/v1/admin/service-areas/${area.id}/delivery-periods`, {
        mode: 'DAILY',
        code: 'ALL',
        name: 'Dnevna dostava',
        sortOrder: 10,
        slotIds: [lunch.id],
      })
      .expect(201);
    const period = await prisma.deliveryPeriod.findFirstOrThrow({
      where: { serviceAreaId: area.id, mode: 'DAILY' },
    });
    await admin
      .post('/v1/admin/delivery-windows', {
        deliveryPeriodId: period.id,
        startMinute: 1080,
        endMinute: 1200,
        dayOffset: -1,
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        maxStops: 500,
        isActive: true,
      })
      .expect(201);

    // 3. Kitchen safety, menu, fleet; food safety approves the kitchen.
    await prepareKitchen(kitchenA.id, `${tag}A`);
    await finance
      .put(`/v1/admin/geography/kitchens/${kitchenA.id}/safety-status`, {
        status: 'APPROVED',
        reason: 'x',
      })
      .expect(403);
    await admin
      .put(`/v1/admin/geography/kitchens/${kitchenA.id}/safety-status`, {
        status: 'APPROVED',
        reason: 'Inspekcija i HACCP plan pregledani (test)',
      })
      .expect(200);

    // 4. Price book for the city (copied from Kragujevac, then published).
    const demoCity = await prisma.city.findFirstOrThrow({ where: { slug: 'kragujevac' } });
    const source = await prisma.priceBook.findFirstOrThrow({
      where: { cityId: demoCity.id, status: 'PUBLISHED', effectiveTo: null },
      orderBy: { effectiveFrom: 'desc' },
    });
    const book = (
      await admin
        .post('/v1/admin/price-books', {
          cityId: city.id,
          name: `Kraljevo ${tag}`,
          defaultVatRatePercent: '20.00',
          cloneFromId: source.id,
        })
        .expect(201)
    ).body;
    await admin
      .post(`/v1/admin/price-books/${book.id}/publish`, {
        effectiveFrom: new Date(Date.now() + 1500).toISOString(),
      })
      .expect(200);
    await new Promise((r) => setTimeout(r, 1800));

    // 5. Area live, then the checklist passes and the city goes live.
    await admin
      .put(`/v1/admin/geography/service-areas/${area.id}`, { name: area.name, status: 'ACTIVE' })
      .expect(200);
    launch = (await admin.get(`/v1/admin/cities/${city.id}/launch-checklist`).expect(200)).body;
    expect(
      launch.checks.filter((c: { ok: boolean }) => !c.ok).map((c: { key: string }) => c.key),
    ).toEqual(['city-active']);
    await admin
      .put(`/v1/admin/cities/${city.id}`, {
        name: `Kraljevo ${tag}`,
        isActive: true,
        centerLat: lat,
        centerLng: lng,
      })
      .expect(200);
    launch = (await admin.get(`/v1/admin/cities/${city.id}/launch-checklist`).expect(200)).body;
    expect(launch.ready).toBe(true);

    // 6. A customer in the new city orders; the plan lands in kitchen A.
    const first = await orderAt(lat + 0.01, lng - 0.01);
    expect(first.sub.kitchenId).toBe(kitchenA.id);
    expect(first.sub.days.every((d) => d.kitchenId === kitchenA.id)).toBe(true);
    const firstDate = fromDbDate(first.sub.days[0]!.localDate);

    // 7. A second kitchen joins the area; kitchen A is full (3 meals/day), so the next plan
    //    goes to kitchen B.
    geo = (
      await admin
        .post('/v1/admin/geography/kitchens', {
          cityId: city.id,
          name: `Kuhinja Kraljevo B ${tag}`,
          addressLine: 'Industrijska 9',
          lat: lat + 0.02,
          lng,
          isActive: true,
        })
        .expect(201)
    ).body;
    const kitchenB = geo.kitchens.find((k) => k.name === `Kuhinja Kraljevo B ${tag}`)!;
    await prepareKitchen(kitchenB.id, `${tag}B`);
    await admin
      .put(`/v1/admin/geography/kitchens/${kitchenB.id}/safety-status`, {
        status: 'APPROVED',
        reason: 'Inspekcija i HACCP plan pregledani (test)',
      })
      .expect(200);
    await admin
      .put(`/v1/admin/geography/kitchens/${kitchenB.id}/service-areas`, {
        links: [{ serviceAreaId: area.id, priority: 20 }],
      })
      .expect(200);
    const second = await orderAt(lat - 0.01, lng + 0.01);
    expect(second.sub.kitchenId).toBe(kitchenB.id);
    expect(second.sub.days.every((d) => d.kitchenId === kitchenB.id)).toBe(true);

    // 8. Production is planned per kitchen: each sees only its own customer.
    const dispatch = addDays(firstDate, -1);
    for (const k of [kitchenA, kitchenB]) {
      const preview = (
        await admin
          .get(`/v1/admin/kitchens/${k.id}/production/preview?date=${dispatch}`)
          .expect(200)
      ).body;
      expect(preview.dayCount).toBe(1);
    }
    const load = (await admin.get(`/v1/admin/kitchen-load?from=${firstDate}&days=3`).expect(200))
      .body as { kitchenId: string; days: { meals: number; utilisation: number | null }[] }[];
    expect(load.find((l) => l.kitchenId === kitchenA.id)!.days[0]).toEqual({
      date: firstDate,
      meals: 3,
      utilisation: 1,
    });
    expect(load.find((l) => l.kitchenId === kitchenB.id)!.days[0]).toMatchObject({
      meals: 3,
      utilisation: null,
    });

    // 9. With every kitchen full, a new quote is refused rather than overbooking.
    await admin
      .put(`/v1/admin/geography/kitchens/${kitchenB.id}`, {
        name: kitchenB.name,
        addressLine: 'Industrijska 9',
        lat: lat + 0.02,
        lng,
        isActive: true,
        dailyCapacityPortions: 3,
      })
      .expect(200);
    const third = await wizardAt(lat, lng, false);
    await expect(configure(third, { pkg: 'PART_LD', durationCode: 'W1' })).rejects.toThrow('422');
    const d5 = await prisma.planDuration.findUniqueOrThrow({ where: { code: 'W1' } });
    const refused = await third
      .put('/v1/me/onboarding/steps/package', {
        durationId: d5.id,
        daysPerWeek: 5,
        promoCode: null,
      })
      .expect(422);
    expect(refused.body.code).toBe('KITCHEN_UNAVAILABLE');

    // The public city list now includes the new city.
    const cities = (await request(app.getHttpServer()).get('/v1/public/cities').expect(200)).body;
    expect(JSON.stringify(cities)).toContain(`Kraljevo ${tag}`);

    // Audit trail of the configuration.
    const audit = await prisma.auditLog.count({
      where: { entityId: { in: [city.id, area.id, kitchenA.id, kitchenB.id] } },
    });
    expect(audit).toBeGreaterThanOrEqual(6);
  }, 240_000);
});
