import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Prisma } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { MenuViewService } from '../src/modules/menus/menu-view.service.js';
import { createTestApp } from './helpers.js';
import { createStaff, createVerifiedCustomer, PASSWORD, WEB_ORIGIN } from './int-helpers.js';
import { planHelpers } from './plan-helpers.js';

/**
 * Phase 3: menus, packages, price books, quotes and meal eligibility. Customer flows use the
 * seeded DEMO Kragujevac data; anything that publishes uses an isolated city per run.
 */
let app: INestApplication;
let prisma: PrismaService;
const server = () => app.getHttpServer();
type TAgent = ReturnType<typeof request.agent>;
const staffClient = (agent: TAgent) => ({
  get: (url: string) => agent.get(url).set('x-fp-client', 'admin'),
  post: (url: string) => agent.post(url).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
  put: (url: string) => agent.put(url).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
  del: (url: string) => agent.delete(url).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
});
type TStaff = ReturnType<typeof staffClient>;

let admin: TStaff;
let finance: TStaff;
let kitchenManager: TStaff;

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  admin = staffClient((await createStaff(app, ['SUPER_ADMIN'])).agent);
  finance = staffClient((await createStaff(app, ['FINANCE'])).agent);
  kitchenManager = staffClient((await createStaff(app, ['KITCHEN_MANAGER'])).agent);
});
afterAll(async () => app?.close());

const { customer, configure, ingredientId } = planHelpers(() => app);

describe('quote (Phase 3 exit check)', () => {
  it('gives the same exact quote for the same plan on every client and completes the wizard', async () => {
    const c = await customer();
    const config = await configure(c);
    const fromWizard = (await c.post('/v1/me/onboarding/quote').expect(201)).body;
    // The browser app (httpOnly cookie session) and the native app (bearer token).
    const web = request.agent(server());
    await web
      .post('/v1/auth/login')
      .set('x-fp-client', 'web')
      .set('Origin', WEB_ORIGIN)
      .send({ email: c.email, password: PASSWORD })
      .expect(200);
    const asWeb = (
      await web
        .post('/v1/quotes')
        .set('x-fp-client', 'web')
        .set('Origin', WEB_ORIGIN)
        .send(config)
        .expect(201)
    ).body;
    const asMobile = (await c.post('/v1/quotes', config).set('x-fp-client', 'mobile').expect(201))
      .body;
    for (const key of [
      'totalAmount',
      'netAmount',
      'vatAmount',
      'packageAmount',
      'deliverySurcharge',
      'discountAmount',
      'firstConsumptionDate',
      'dropCount',
      'mealCount',
    ]) {
      expect(asWeb[key]).toEqual(fromWizard[key]);
      expect(asMobile[key]).toEqual(fromWizard[key]);
    }
    expect(asWeb.lines).toEqual(asMobile.lines);
    expect(asWeb.deliveries).toEqual(asMobile.deliveries);

    // Amounts come from the published price: PART_BL, 15 days, 5 days/week, DAILY, KCAL_2000.
    const price = await prisma.packagePrice.findFirstOrThrow({
      where: {
        packageTemplateId: config.packageTemplateId,
        durationId: config.durationId,
        portionTier: 'KCAL_2000',
        deliveryMode: 'DAILY',
        daysPerWeek: 5,
        priceBook: { status: 'PUBLISHED', effectiveTo: null, city: { slug: 'kragujevac' } },
      },
    });
    expect(fromWizard.totalAmount).toBe(price.grossAmount.toFixed(2));
    const net = new Prisma.Decimal(fromWizard.netAmount);
    expect(net.plus(fromWizard.vatAmount).toFixed(2)).toBe(fromWizard.totalAmount);
    expect(fromWizard).toMatchObject({
      currency: 'RSD',
      // 21 days, weekdays only (ADR 029): 3 weeks × 5 = 15 days with meals.
      consumptionDays: 15,
      mealCount: 45,
      dropCount: 15,
      blockers: [],
      canProceedToCheckout: true,
    });
    // Evening-before window: each delivery is the day before its consumption date.
    const first = fromWizard.deliveries[0];
    expect(first.consumptionDates).toEqual([fromWizard.firstConsumptionDate]);
    expect(new Date(first.deliveryDate).getTime()).toBe(
      new Date(fromWizard.firstConsumptionDate).getTime() - 86_400_000,
    );

    const stored = await c.get(`/v1/quotes/${fromWizard.id}`).expect(200);
    expect(stored.body.totalAmount).toBe(fromWizard.totalAmount);
    const valid = await c.post(`/v1/quotes/${fromWizard.id}/validate`).expect(200);
    expect(valid.body).toEqual({ valid: true, reasons: [] });

    const done = await c
      .put('/v1/me/onboarding/steps/review', { quoteId: fromWizard.id })
      .expect(200);
    expect(done.body.state).toBe('COMPLETE');

    // Quotes are immutable evidence.
    await expect(
      prisma.quote.update({ where: { id: fromWizard.id }, data: { totalAmount: '1.00' } }),
    ).rejects.toThrow();
  });

  it('groups two consecutive days per drop only in the every-two-days mode', async () => {
    const c = await customer();
    await configure(c, { mode: 'EVERY_TWO_DAYS', pkg: 'PART_LD' });
    const quote = (await c.post('/v1/me/onboarding/quote').expect(201)).body;
    // 15 weekdays (21-day plan): two consecutive days share a box (Mon+Tue, Wed+Thu); Friday and
    // Monday never do. The exact count depends on the starting weekday (9 from a Monday).
    const drops = quote.deliveries as { consumptionDates: string[] }[];
    expect(drops.flatMap((d) => d.consumptionDates)).toHaveLength(15);
    expect(quote.dropCount).toBe(drops.length);
    expect(drops.length).toBeGreaterThanOrEqual(8);
    expect(drops.length).toBeLessThanOrEqual(10);
    for (const d of drops) {
      expect(d.consumptionDates.length).toBeLessThanOrEqual(2);
      if (d.consumptionDates.length === 2) {
        const [a, b] = d.consumptionDates.map((x) => new Date(`${x}T12:00:00Z`).getTime());
        expect(b! - a!).toBe(86_400_000);
      }
    }
    expect(drops.some((d) => d.consumptionDates.length === 2)).toBe(true);
  });

  it('caps a promotion at the margin floor instead of silently selling below cost', async () => {
    const code = `IT${randomUUID().slice(0, 6).toUpperCase()}`;
    await finance
      .post('/v1/admin/promotions')
      .send({
        code,
        name: 'Integracioni test',
        kind: 'PERCENT',
        value: '90.00',
        validFrom: new Date(Date.now() - 60_000).toISOString(),
        isActive: true,
        firstOrderOnly: false,
        perCustomerLimit: 1,
      })
      .expect(201);
    const c = await customer();
    await configure(c, { promoCode: code });
    const quote = (await c.post('/v1/me/onboarding/quote').expect(201)).body;
    expect(Number(quote.discountAmount)).toBeGreaterThan(0);
    expect(Number(quote.discountAmount)).toBeLessThan(Number(quote.packageAmount) * 0.9);
    expect(quote.warnings.map((w: { code: string }) => w.code)).toContain('PROMO_CAPPED_BY_MARGIN');

    const unknown = await c
      .put('/v1/me/onboarding/steps/package', {
        durationId: (await prisma.planDuration.findUniqueOrThrow({ where: { code: 'W3' } })).id,
        daysPerWeek: 5,
        promoCode: 'NE-POSTOJI',
      })
      .expect(422);
    expect(unknown.body.code).toBe('PROMOTION_INVALID');
  });

  it('never shows another customer’s quote', async () => {
    const a = await customer();
    await configure(a);
    const quote = (await a.post('/v1/me/onboarding/quote').expect(201)).body;
    const b = await customer();
    await b.get(`/v1/quotes/${quote.id}`).expect(404);
    await b.post(`/v1/quotes/${quote.id}/validate`).expect(404);
  });
});

describe('weekly plans and the trial day (ADR 029)', () => {
  it('7 days give 5 or 7 days with meals; 21 days give 15', async () => {
    const weekdays = await customer();
    await configure(weekdays, { pkg: 'PART_LD', durationCode: 'W1', daysPerWeek: 5 });
    const a = (await weekdays.post('/v1/me/onboarding/quote').expect(201)).body;
    expect(a).toMatchObject({ durationLabel: '7 dana', consumptionDays: 5, mealCount: 15 });

    const everyDay = await customer();
    await configure(everyDay, { pkg: 'PART_LD', durationCode: 'W1', daysPerWeek: 7 });
    const b = (await everyDay.post('/v1/me/onboarding/quote').expect(201)).body;
    expect(b).toMatchObject({ consumptionDays: 7, mealCount: 21 });
    // Every day includes the weekend: two of the seven dates are a Saturday and a Sunday.
    const weekend = b.deliveries
      .flatMap((d: { consumptionDates: string[] }) => d.consumptionDates)
      .filter((d: string) => [0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay()));
    expect(weekend).toHaveLength(2);

    const options = (await everyDay.get('/v1/me/plan-options').expect(200)).body;
    const codes = options.durations.map((d: { code: string }) => d.code);
    expect(codes).toEqual(['TRIAL1', 'W1', 'W3']);
    const w3 = options.durations.find((d: { code: string }) => d.code === 'W3');
    expect(w3).toMatchObject({ weeks: 3, label: '21 dan' });
    const cell = options.prices.find(
      (p: { durationId: string; daysPerWeek: number }) =>
        p.durationId === w3.id && p.daysPerWeek === 5,
    );
    expect(cell.mealDays).toBe(15);
  });

  it('offers the one-day trial once per customer and once per address', async () => {
    const first = await customer();
    // A street of its own: the test database keeps trial orders between runs.
    const street = `Probna ${randomUUID().slice(0, 8)}`;
    await prisma.customerAddress.update({ where: { id: first.addressId }, data: { street } });
    await configure(first, { pkg: 'PART_LD', durationCode: 'TRIAL1' });
    const quote = (await first.post('/v1/me/onboarding/quote').expect(201)).body;
    expect(quote).toMatchObject({ durationLabel: 'Test dan', consumptionDays: 1, mealCount: 3 });
    await first
      .post('/v1/checkouts', {
        quoteId: quote.id,
        paymentMethod: 'COD',
        acceptTerms: true,
        acceptCashOnDelivery: true,
      })
      .set('Idempotency-Key', randomUUID())
      .expect(201);
    // The same customer: no second trial.
    const again = await first.post('/v1/me/onboarding/quote').expect(422);
    expect(again.body.code).toBe('TRIAL_ALREADY_USED');

    // Another account at the same address (other spelling of the street): no trial either.
    const neighbour = await customer();
    await prisma.customerAddress.update({
      where: { id: neighbour.addressId },
      data: { street: street.toUpperCase() },
    });
    // A 7-day plan is open to them; choosing the trial is refused already in the wizard step.
    await configure(neighbour, { pkg: 'PART_LD', durationCode: 'W1' });
    const trial = await prisma.planDuration.findUniqueOrThrow({ where: { code: 'TRIAL1' } });
    const refused = await neighbour
      .put('/v1/me/onboarding/steps/package', {
        durationId: trial.id,
        daysPerWeek: 5,
        promoCode: null,
      })
      .expect(422);
    expect(refused.body.code).toBe('TRIAL_ALREADY_USED');
    await neighbour.post('/v1/me/onboarding/quote').expect(201);
  });
});

describe('meal eligibility and allergen safety', () => {
  /**
   * Eligibility per option, keyed by its recipes joined with "+". A combined meal (ADR 025)
   * reports only its first recipe as `recipeSlug`, so keying by that alone let the combo
   * overwrite the single meal.
   */
  const optionsBy = (menu: {
    days: {
      slots: {
        options: { items: { recipeSlug: string }[]; eligibility: { status: string } }[];
      }[];
    }[];
  }) => {
    const map = new Map<string, string>();
    for (const day of menu.days)
      for (const slot of day.slots)
        for (const o of slot.options)
          map.set(o.items.map((i) => i.recipeSlug).join('+'), o.eligibility.status);
    return map;
  };

  it('hides milk through a sub-recipe sauce while other meals stay eligible', async () => {
    const c = await customer();
    await configure(c, { allergens: ['MILK'] });
    const menu = (await c.get('/v1/me/menu').expect(200)).body;
    expect(menu.profileSafety.status).toBe('SAFE');
    const status = optionsBy(menu);
    expect(status.get('demo-ovsena-kasa')).toBe('NOT_ELIGIBLE');
    // Milk is only in the yogurt sauce sub-recipe of the chicken bowl.
    expect(status.get('demo-piletina-kinoa-avokado')).toBe('NOT_ELIGIBLE');
    expect(status.get('demo-kinoa-salata')).toBe('ELIGIBLE');
    const quote = (await c.post('/v1/me/onboarding/quote').expect(201)).body;
    expect(quote.canProceedToCheckout).toBe(true);
  });

  it('blocks checkout when the kitchen cannot control the declared allergen', async () => {
    const c = await customer();
    await configure(c, { allergens: ['NUTS'] }); // demo kitchen: NUTS not controlled
    const menu = (await c.get('/v1/me/menu').expect(200)).body;
    expect(menu.profileSafety.status).toBe('NOT_ELIGIBLE');
    expect([...optionsBy(menu).values()].every((s) => s === 'NOT_ELIGIBLE')).toBe(true);
    const quote = (await c.post('/v1/me/onboarding/quote').expect(201)).body;
    expect(quote.canProceedToCheckout).toBe(false);
    expect(quote.blockers[0].code).toBe('ALLERGEN_PROFILE_NOT_SERVICEABLE');
    const review = await c.put('/v1/me/onboarding/steps/review', { quoteId: quote.id }).expect(409);
    expect(review.body.message).toContain('podršku');
  });

  it('requires manual review for allergens without a kitchen record or follow-up requests', async () => {
    const celery = await customer();
    await configure(celery, { allergens: ['CELERY'] });
    const menu = (await celery.get('/v1/me/menu').expect(200)).body;
    expect(menu.profileSafety.status).toBe('REQUIRES_MANUAL_REVIEW');
    const followUp = await customer();
    await configure(followUp, { declaration: 'NEEDS_FOLLOW_UP' });
    const quote = (await followUp.post('/v1/me/onboarding/quote').expect(201)).body;
    expect(quote.blockers.map((b: { code: string }) => b.code)).toEqual([
      'ALLERGEN_REVIEW_REQUIRED',
    ]);
  });

  it('rejects contradictory allergen answers', async () => {
    const c = await customer();
    await c
      .put('/v1/me/onboarding/steps/preferences', { programId: null, excludedIngredients: [] })
      .expect(200);
    const res = await c
      .put('/v1/me/onboarding/steps/allergens', {
        declaration: 'DECLARED',
        allergenCodes: [],
        acceptAllergenPolicy: false,
      })
      .expect(422);
    expect(res.body.fieldErrors.allergenCodes).toBeDefined();
  });

  it('marks meals without a long enough validated holding time for the delivery mode', async () => {
    const c = await customer();
    await configure(c, { mode: 'EVERY_TWO_DAYS' });
    const status = optionsBy((await c.get('/v1/me/menu').expect(200)).body);
    expect(status.get('demo-ovsena-kasa')).toBe('MODE_INCOMPATIBLE'); // 30 h < 54 h
    expect(status.get('demo-piletina-kinoa-avokado')).toBe('ELIGIBLE'); // 60 h
  });

  it('treats excluded ingredients as preferences, separate from allergens', async () => {
    const c = await customer();
    await configure(c);
    await c
      .put('/v1/me/onboarding/steps/preferences', {
        programId: null,
        excludedIngredients: [
          { ingredientId: await ingredientId('DEMO-AVOCADO'), reason: 'DISLIKE' },
        ],
      })
      .expect(200);
    const status = optionsBy((await c.get('/v1/me/menu').expect(200)).body);
    expect(status.get('demo-kinoa-salata')).toBe('EXCLUDED_PREFERENCE');
    expect(status.get('demo-piletina-spanac')).toBe('ELIGIBLE');
    const profile = (await c.get('/v1/me/food-profile').expect(200)).body;
    expect(profile.allergens).toEqual([]);
  });

  it('publishes the menu publicly without any personal eligibility', async () => {
    const res = await request(server())
      .get('/v1/public/menus')
      .query({ city: 'kragujevac' })
      .expect(200);
    expect(res.body.days.length).toBeGreaterThan(0);
    const option = res.body.days[0].slots[0].options[0];
    expect(option.eligibility).toBeNull();
    expect(option.allergenDataComplete).toBe(true);
    const plans = await request(server())
      .get('/v1/public/plans')
      .query({ city: 'kragujevac' })
      .expect(200);
    expect(plans.body.plans.map((p: { code: string }) => p.code)).toEqual(
      expect.arrayContaining(['COMPLETE', 'PART_BD', 'PART_BL', 'PART_LD']),
    );
  });
});

/** An isolated city + kitchen so publishing never affects the seeded demo data. */
const isolatedCity = async () => {
  const tag = randomUUID().slice(0, 6);
  const city = await prisma.city.create({
    data: {
      name: `Test grad ${tag}`,
      slug: `it-${tag}`,
      code: `I${tag.slice(0, 5).toUpperCase()}`,
      isActive: true,
      centerLat: new Prisma.Decimal(1),
      centerLng: new Prisma.Decimal(1),
    },
  });
  const kitchen = await prisma.kitchen.create({
    data: {
      cityId: city.id,
      name: `Test kuhinja ${tag}`,
      addressLine: 'Test',
      lat: new Prisma.Decimal(1),
      lng: new Prisma.Decimal(1),
      isActive: true,
    },
  });
  return { city, kitchen };
};

describe('price book publishing guardrails', () => {
  it('blocks loss-making prices without an authorised override, then freezes the book', async () => {
    const { city, kitchen } = await isolatedCity();
    await admin
      .post(`/v1/admin/kitchens/${kitchen.id}/cost-assumptions`)
      .send({
        effectiveFrom: new Date().toISOString(),
        laborPerMeal: '50.00',
        energyPerMeal: '10.00',
        packingPerMeal: '10.00',
        deliveryCostPerDrop: '150.00',
        paymentFeePercent: '2.00',
        wasteAllowancePercent: '5.00',
        overheadPerMeal: '40.00',
        minContributionMarginPercent: '25.00',
      })
      .expect(201);
    const pkg = await prisma.packageTemplate.findUniqueOrThrow({ where: { code: 'PART_LD' } });
    const duration = await prisma.planDuration.findUniqueOrThrow({ where: { code: 'W1' } });
    const book = (
      await finance
        .post('/v1/admin/price-books')
        .send({ cityId: city.id, name: 'Test cenovnik', defaultVatRatePercent: '20.00' })
        .expect(201)
    ).body;
    const priceInput = {
      packageTemplateId: pkg.id,
      durationId: duration.id,
      portionTier: 'KCAL_2000',
      deliveryMode: 'DAILY',
      daysPerWeek: 5,
      grossAmount: '500.00',
    };
    const preview = await finance
      .post(`/v1/admin/price-books/${book.id}/preview`)
      .send(priceInput)
      .expect(200);
    expect(preview.body.status).toBe('LOSS');
    expect(Number(preview.body.minGross)).toBeGreaterThan(500);

    const detail = (
      await finance.put(`/v1/admin/price-books/${book.id}/prices`).send(priceInput).expect(200)
    ).body;
    expect(detail.marginSummary.loss).toBe(1);

    const effectiveFrom = new Date(Date.now() + 60_000).toISOString();
    const blocked = await finance
      .post(`/v1/admin/price-books/${book.id}/publish`)
      .send({ effectiveFrom })
      .expect(422);
    expect(blocked.body.code).toBe('PUBLISH_BLOCKED');
    // Even with a reason, FINANCE lacks pricing.override_margin.
    await finance
      .post(`/v1/admin/price-books/${book.id}/publish`)
      .send({ effectiveFrom, overrideReason: 'Probna cena za test integracije' })
      .expect(422);
    await admin
      .post(`/v1/admin/price-books/${book.id}/publish`)
      .send({ effectiveFrom })
      .expect(422);
    const published = await admin
      .post(`/v1/admin/price-books/${book.id}/publish`)
      .send({ effectiveFrom, overrideReason: 'Probna cena za test integracije' })
      .expect(200);
    expect(published.body).toMatchObject({
      status: 'PUBLISHED',
      publishOverrideReason: expect.any(String),
    });

    // Published prices are frozen in the API and in the database.
    const frozen = await finance
      .put(`/v1/admin/price-books/${book.id}/prices`)
      .send(priceInput)
      .expect(409);
    expect(frozen.body.code).toBe('CONFLICT');
    await expect(
      prisma.packagePrice.updateMany({
        where: { priceBookId: book.id },
        data: { grossAmount: '1.00' },
      }),
    ).rejects.toThrow();

    // A successor closes the predecessor at its own start, never retroactively.
    const next = (
      await finance
        .post('/v1/admin/price-books')
        .send({
          cityId: city.id,
          name: 'Test 2',
          defaultVatRatePercent: '20.00',
          cloneFromId: book.id,
        })
        .expect(201)
    ).body;
    expect(next.prices).toHaveLength(1);
    await finance
      .put(`/v1/admin/price-books/${next.id}/prices`)
      .send({ ...priceInput, grossAmount: preview.body.minGross })
      .expect(200);
    const start = new Date(Date.now() + 120_000).toISOString();
    await finance
      .post(`/v1/admin/price-books/${next.id}/publish`)
      .send({ effectiveFrom: start })
      .expect(200);
    const old = await prisma.priceBook.findUniqueOrThrow({ where: { id: book.id } });
    expect(old.effectiveTo?.toISOString()).toBe(start);
    await finance
      .post(`/v1/admin/price-books/${next.id}/publish`)
      .send({ effectiveFrom: new Date(Date.now() - 3_600_000).toISOString() })
      .expect(422);
  });

  it('enforces pricing permissions', async () => {
    await kitchenManager
      .post('/v1/admin/price-books')
      .send({ cityId: randomUUID(), name: 'X', defaultVatRatePercent: '20.00' })
      .expect(403);
    const c = await createVerifiedCustomer(app);
    await request(server())
      .get('/v1/admin/price-books')
      .set('Authorization', `Bearer ${c.accessToken}`)
      .expect(403);
  });
});

describe('menu publishing and kitchen safety', () => {
  it('rotation: combined meals and alternatives, holding checks, frozen when published, successor', async () => {
    const { kitchen } = await isolatedCity();
    const salad = await prisma.recipeVersion.findFirstOrThrow({
      where: { status: 'APPROVED', recipe: { slug: 'demo-kinoa-salata' } },
      include: { recipe: true },
    });
    const fruit = await prisma.recipeVersion.findFirstOrThrow({
      where: { status: 'APPROVED', recipe: { slug: 'demo-banana-orasi' } },
      include: { recipe: true },
    });
    const lunch = await prisma.mealSlot.findUniqueOrThrow({ where: { code: 'LUNCH' } });
    const cycle = (
      await kitchenManager
        .post('/v1/admin/menus')
        .send({ kitchenId: kitchen.id, name: 'Test rotacija', lengthDays: 2 })
        .expect(201)
    ).body;
    expect(cycle).toMatchObject({ lengthDays: 2, startDate: null, status: 'DRAFT' });
    const [day1, day2] = cycle.days as { id: string; dayIndex: number }[];
    // Two alternatives for lunch on day 1: the salad, or the salad together with fruit.
    await kitchenManager
      .post(`/v1/admin/menus/${cycle.id}/options`)
      .send({ menuDayId: day1!.id, mealSlotId: lunch.id, recipeVersionIds: [salad.id] })
      .expect(201);
    const combo = (
      await kitchenManager
        .post(`/v1/admin/menus/${cycle.id}/options`)
        .send({ menuDayId: day1!.id, mealSlotId: lunch.id, recipeVersionIds: [salad.id, fruit.id] })
        .expect(201)
    ).body.days[0].options[1];
    expect(combo.displayName).toBe(`${salad.recipe.name} + ${fruit.recipe.name}`);
    expect(combo.items).toHaveLength(2);
    expect(combo.defaultPriority).toBeGreaterThan(10);
    await kitchenManager
      .post(`/v1/admin/menus/${cycle.id}/options`)
      .send({ menuDayId: day1!.id, mealSlotId: lunch.id, recipeVersionIds: [salad.id, salad.id] })
      .expect(422);
    // Day 3 copies day 1, then day 2 is removed: days stay 1 … N.
    let detail = (
      await kitchenManager
        .post(`/v1/admin/menus/${cycle.id}/days`)
        .send({ copyFromDayId: day1!.id })
        .expect(201)
    ).body;
    expect(detail.days.map((d: { options: unknown[] }) => d.options.length)).toEqual([2, 0, 2]);
    detail = (await kitchenManager.del(`/v1/admin/menu-days/${day2!.id}`).expect(200)).body;
    expect(detail.lengthDays).toBe(2);
    expect(detail.days.map((d: { dayIndex: number }) => d.dayIndex)).toEqual([1, 2]);
    expect(detail.check.errors.map((e: { code: string }) => e.code)).toContain(
      'HOLDING_NOT_VALIDATED',
    );

    // KITCHEN_MANAGER may draft but not publish menus.
    await kitchenManager
      .post(`/v1/admin/menus/${cycle.id}/publish`)
      .send({ startDate: '2027-03-01' })
      .expect(403);
    const blocked = await admin
      .post(`/v1/admin/menus/${cycle.id}/publish`)
      .send({ startDate: '2027-03-01' })
      .expect(422);
    expect(blocked.body.code).toBe('PUBLISH_BLOCKED');
    for (const v of [salad, fruit]) {
      await kitchenManager
        .post(`/v1/admin/kitchens/${kitchen.id}/recipe-validations`)
        .send({ recipeVersionId: v.id, validatedHoldingHours: 48, evidence: 'Test validacija' })
        .expect(201);
    }
    await admin
      .post(`/v1/admin/menus/${cycle.id}/publish`)
      .send({ startDate: '2020-01-01' })
      .expect(422);
    const published = (
      await admin
        .post(`/v1/admin/menus/${cycle.id}/publish`)
        .send({ startDate: '2027-03-01' })
        .expect(200)
    ).body;
    expect(published).toMatchObject({
      status: 'PUBLISHED',
      startDate: '2027-03-01',
      endDate: null,
    });

    const locked = await kitchenManager
      .del(`/v1/admin/menu-options/${published.days[0].options[0].id}`)
      .expect(409);
    expect(locked.body.code).toBe('MENU_NOT_EDITABLE');
    await expect(
      prisma.menuOption.deleteMany({ where: { menuDay: { menuCycleId: cycle.id } } }),
    ).rejects.toThrow();

    // The 2-day rotation repeats; a copy published later takes over from its start.
    const copy = (
      await kitchenManager.post(`/v1/admin/menus/${cycle.id}/copy`).send({}).expect(201)
    ).body;
    expect(copy).toMatchObject({ status: 'DRAFT', lengthDays: 2 });
    await admin
      .post(`/v1/admin/menus/${copy.id}/publish`)
      .send({ startDate: '2027-03-06' })
      .expect(200);
    const first = await prisma.menuCycle.findUniqueOrThrow({ where: { id: cycle.id } });
    expect(first.endDate?.toISOString().slice(0, 10)).toBe('2027-03-05');
    // Nothing may start before a later published menu.
    const third = (
      await kitchenManager.post(`/v1/admin/menus/${cycle.id}/copy`).send({}).expect(201)
    ).body;
    const later = await admin
      .post(`/v1/admin/menus/${third.id}/publish`)
      .send({ startDate: '2027-03-04' })
      .expect(422);
    expect(later.body.message).toContain('kasnije');

    const view = await app
      .get(MenuViewService)
      .publishedMenu(kitchen.id, '2027-03-01', '2027-03-08', null);
    const copyDetail = (await kitchenManager.get(`/v1/admin/menus/${copy.id}`).expect(200)).body;
    const dayOf = (date: string) => {
      const ids = view.days
        .find((d) => d.date === date)!
        .slots.find((x) => x.code === 'LUNCH')!
        .options.map((o) => o.optionId);
      for (const [label, m] of [
        ['A', published],
        ['B', copyDetail],
      ] as const) {
        const day = m.days.find((d: { options: { id: string }[] }) =>
          d.options.some((o) => ids.includes(o.id)),
        );
        if (day) return `${label}${day.dayIndex}`;
      }
      return null;
    };
    // The first menu alternates its 2 days until 5 March; the copy starts again at day 1.
    expect(
      ['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-05', '2027-03-06', '2027-03-07'].map(
        dayOf,
      ),
    ).toEqual(['A1', 'A2', 'A1', 'A1', 'B1', 'B2']);
    const served = view.days.find((d) => d.date === '2027-03-03')!.slots[0]!.options[1]!;
    expect(served.recipeVersionIds).toEqual([salad.id, fruit.id]);
    expect(served.name).toBe(`${salad.recipe.name} + ${fruit.recipe.name}`);
    expect(served.holdingHours).toBe(48);
  });

  it('hides a meal from the public menu once its recipe has no approved version', async () => {
    const { city, kitchen } = await isolatedCity();
    const lunch = await prisma.mealSlot.findUniqueOrThrow({ where: { code: 'LUNCH' } });
    const program = await prisma.dietProgram.findUniqueOrThrow({ where: { code: 'VEGAN' } });
    const approved = async (recipeId: string, version: number) => {
      const { id } = await prisma.recipeVersion.create({
        data: { recipeId, version, plannedServingCount: 1, yieldFactor: '1' },
      });
      await prisma.recipeVersion.update({ where: { id }, data: { status: 'IN_REVIEW' } });
      await prisma.recipeVersion.update({ where: { id }, data: { status: 'APPROVED' } });
      return id;
    };
    const retire = (id: string) =>
      prisma.recipeVersion.update({ where: { id }, data: { status: 'RETIRED' } });
    const tag = randomUUID().slice(0, 6);
    const recipe = await prisma.recipe.create({
      data: { slug: `it-povuceno-${tag}`, name: `Test jelo ${tag}`, mealCategory: 'LUNCH' },
    });
    const first = await approved(recipe.id, 1);
    const cycle = await prisma.menuCycle.create({
      data: {
        kitchenId: kitchen.id,
        name: 'Test',
        days: {
          create: {
            kitchenId: kitchen.id,
            dayIndex: 1,
            options: {
              create: {
                mealSlotId: lunch.id,
                portionTiers: ['STANDARD'],
                items: { create: { recipeVersionId: first } },
                programs: { create: { programId: program.id } },
              },
            },
          },
        },
      },
    });
    await prisma.menuCycle.update({
      where: { id: cycle.id },
      data: { status: 'PUBLISHED', startDate: new Date('2027-03-01'), publishedAt: new Date() },
    });
    const days = async () =>
      (
        await request(server())
          .get('/v1/public/menus')
          .query({ city: city.slug, from: '2027-03-01', to: '2027-03-01' })
          .expect(200)
      ).body.days;
    expect((await days())[0].slots[0].options[0].programIds).toEqual([program.id]);
    // A newer version replaces the first one: the meal is still offered.
    await retire(first);
    const second = await approved(recipe.id, 2);
    expect(await days()).toHaveLength(1);
    await retire(second);
    expect(await days()).toEqual([]);
  });

  it('only lets allergen reviewers change the cross-contact matrix, with an audit entry', async () => {
    const { kitchen } = await isolatedCity();
    await finance
      .put(`/v1/admin/kitchens/${kitchen.id}/allergen-controls`)
      .send({ allergenCode: 'MILK', control: 'CONTROLLED', evidence: 'Procedura 7' })
      .expect(403);
    const res = await kitchenManager
      .put(`/v1/admin/kitchens/${kitchen.id}/allergen-controls`)
      .send({ allergenCode: 'MILK', control: 'CONTROLLED', evidence: 'Procedura 7' })
      .expect(200);
    expect(
      res.body.controls.find((c: { allergenCode: string }) => c.allergenCode === 'MILK'),
    ).toMatchObject({
      control: 'CONTROLLED',
    });
    const audit = await prisma.auditLog.findFirst({
      where: { entityId: kitchen.id, action: 'kitchen.allergen_control.set' },
    });
    expect(audit).not.toBeNull();
  });

  it('refuses menu options on recipe versions that are not approved (database rule)', async () => {
    const draft = await prisma.recipeVersion.findFirstOrThrow({ where: { status: 'DRAFT' } });
    const day = await prisma.menuDay.findFirstOrThrow({
      where: { menuCycle: { status: 'DRAFT' } },
    });
    const slot = await prisma.mealSlot.findUniqueOrThrow({ where: { code: 'DINNER' } });
    await expect(
      prisma.menuOption.create({
        data: {
          menuDayId: day.id,
          mealSlotId: slot.id,
          portionTiers: ['STANDARD'],
          items: { create: [{ recipeVersionId: draft.id }] },
        },
      }),
    ).rejects.toThrow(/approved recipe version/);
  });
});

describe('weekdays or every day, daily or every-two-days delivery (ADR 026)', () => {
  it('offers and accepts only 5 or 7 days and one delivery a day or every two days', async () => {
    const c = await customer();
    await c
      .put('/v1/me/onboarding/steps/preferences', { programId: null, excludedIngredients: [] })
      .expect(200);
    await c
      .put('/v1/me/onboarding/steps/allergens', {
        declaration: 'NONE',
        allergenCodes: [],
        acceptAllergenPolicy: false,
      })
      .expect(200);
    const options = (await c.get('/v1/me/plan-options').expect(200)).body;
    expect(options.modes.map((m: { mode: string }) => m.mode)).toEqual(['DAILY', 'EVERY_TWO_DAYS']);
    expect(new Set(options.prices.map((p: { daysPerWeek: number }) => p.daysPerWeek))).toEqual(
      new Set([5, 7]),
    );
    const pkg = options.packages[0];
    // Only the calorie levels are on sale; the old portion sizes are history (ADR 038).
    await c
      .put('/v1/me/onboarding/steps/meals', { packageTemplateId: pkg.id, portionTier: 'STANDARD' })
      .expect(422);
    await c
      .put('/v1/me/onboarding/steps/meals', { packageTemplateId: pkg.id, portionTier: 'KCAL_2000' })
      .expect(200);
    await c
      .put('/v1/me/onboarding/steps/delivery-mode', { deliveryMode: 'MULTIPLE_DAILY' })
      .expect(422);
    const config = await configure(c);
    await c
      .put('/v1/me/onboarding/steps/package', { durationId: config.durationId, daysPerWeek: 6 })
      .expect(422);
    await c.post('/v1/quotes', { ...config, daysPerWeek: 6 }).expect(422);
    await c.post('/v1/quotes', { ...config, deliveryMode: 'MULTIPLE_DAILY' }).expect(422);
    const weekend = (await c.post('/v1/quotes', { ...config, daysPerWeek: 7 }).expect(201)).body;
    expect(weekend.daysPerWeek).toBe(7);
  });

  it('per-meal delivery cannot be switched on, and new price books leave old combinations out', async () => {
    const area = await prisma.serviceArea.findFirstOrThrow({
      where: { city: { slug: 'kragujevac' } },
    });
    await admin
      .put(`/v1/admin/service-areas/${area.id}/delivery-modes/MULTIPLE_DAILY`)
      .send({
        isEnabled: true,
        minHoldingHours: 12,
        orderLeadHours: 24,
        description: 'Test',
        storageNote: 'Test',
      })
      .expect(400);
    await expect(
      prisma.deliveryModeSetting.upsert({
        where: { serviceAreaId_mode: { serviceAreaId: area.id, mode: 'MULTIPLE_DAILY' } },
        create: {
          serviceAreaId: area.id,
          mode: 'MULTIPLE_DAILY',
          isEnabled: true,
          minHoldingHours: 12,
          orderLeadHours: 24,
          description: 'Test',
          storageNote: 'Test',
        },
        update: { isEnabled: true },
      }),
    ).rejects.toThrow();

    const source = await prisma.priceBook.findFirstOrThrow({
      where: { status: 'PUBLISHED', city: { slug: 'kragujevac' } },
      include: { prices: true },
      orderBy: { publishedAt: 'desc' },
    });
    const { city } = await isolatedCity();
    const clone = (
      await finance
        .post('/v1/admin/price-books')
        .send({
          cityId: city.id,
          name: 'Kopija',
          defaultVatRatePercent: '20.00',
          cloneFromId: source.id,
        })
        .expect(201)
    ).body;
    const rows = await prisma.packagePrice.findMany({ where: { priceBookId: clone.id } });
    expect(rows.length).toBe(
      source.prices.filter((p) => p.daysPerWeek !== 6 && p.deliveryMode !== 'MULTIPLE_DAILY')
        .length,
    );
    expect(
      rows.every((p) => [5, 7].includes(p.daysPerWeek) && p.deliveryMode !== 'MULTIPLE_DAILY'),
    ).toBe(true);
  });
});

describe('one delivery mode (ADR 044)', () => {
  it('answers the delivery step for the customer when only one mode is offered', async () => {
    const c = await customer();
    const { serviceAreaId } = await prisma.customerAddress.findUniqueOrThrow({
      where: { id: c.addressId },
    });
    const twoDays = { serviceAreaId: serviceAreaId!, mode: 'EVERY_TWO_DAYS' as const };
    await prisma.deliveryModeSetting.updateMany({ where: twoDays, data: { isEnabled: false } });
    try {
      await c
        .put('/v1/me/onboarding/steps/preferences', { programId: null, excludedIngredients: [] })
        .expect(200);
      await c
        .put('/v1/me/onboarding/steps/allergens', {
          declaration: 'NONE',
          allergenCodes: [],
          acceptAllergenPolicy: false,
        })
        .expect(200);
      const options = (await c.get('/v1/me/plan-options').expect(200)).body;
      const pkg = options.packages.find((p: { code: string }) => p.code === 'PART_BL');
      const after = await c
        .put('/v1/me/onboarding/steps/meals', {
          packageTemplateId: pkg.id,
          portionTier: 'KCAL_2000',
        })
        .expect(200);
      expect(after.body.state).toBe('DELIVERY_WINDOW');
      expect(
        after.body.steps.find((s: { step: string }) => s.step === 'DELIVERY_MODE'),
      ).toMatchObject({ completed: true, available: false });
    } finally {
      await prisma.deliveryModeSetting.updateMany({ where: twoDays, data: { isEnabled: true } });
    }
  });
});
