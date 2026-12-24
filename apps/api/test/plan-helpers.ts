import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { expect } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createVerifiedCustomer } from './int-helpers.js';

export const INSIDE_DEMO_ZONE = { lat: 44.0128, lng: 20.9114 };

/** Customer and onboarding-wizard helpers shared by the plan, checkout and calendar suites. */
export const planHelpers = (getApp: () => INestApplication) => {
  const server = () => getApp().getHttpServer();
  const prisma = () => getApp().get(PrismaService);
  /** A verified customer with a serviceable Kragujevac address and the first wizard steps. */
  const customer = async () => {
    const c = await createVerifiedCustomer(getApp());
    const as = (r: request.Test) => r.set('Authorization', `Bearer ${c.accessToken}`);
    const get = (url: string) => as(request(server()).get(url));
    const post = (url: string, body: object = {}) => as(request(server()).post(url)).send(body);
    const put = (url: string, body: object) => as(request(server()).put(url)).send(body);
    await put('/v1/me/onboarding/steps/profile', { displayName: 'Ana' }).expect(200);
    const address = await post('/v1/me/addresses', {
      street: 'Test',
      houseNumber: '1',
      locationSource: 'USER_PINNED',
      ...INSIDE_DEMO_ZONE,
    }).expect(201);
    await put('/v1/me/onboarding/steps/address', { addressId: address.body.id }).expect(200);
    return { ...c, get, post, put, addressId: address.body.id as string };
  };
  type TCustomer = Awaited<ReturnType<typeof customer>>;

  /** Completes the wizard up to the package step and returns the chosen configuration. */
  const configure = async (
    c: TCustomer,
    input: {
      allergens?: string[];
      declaration?: 'NONE' | 'DECLARED' | 'NEEDS_FOLLOW_UP';
      mode?: 'DAILY' | 'EVERY_TWO_DAYS';
      pkg?: string;
      durationCode?: string;
      promoCode?: string;
      daysPerWeek?: 5 | 7;
      tier?: string;
    } = {},
  ) => {
    const allergens = input.allergens ?? [];
    await c
      .put('/v1/me/onboarding/steps/preferences', { programId: null, excludedIngredients: [] })
      .expect(200);
    await c
      .put('/v1/me/onboarding/steps/allergens', {
        declaration: input.declaration ?? (allergens.length ? 'DECLARED' : 'NONE'),
        allergenCodes: allergens,
        acceptAllergenPolicy: allergens.length > 0,
      })
      .expect(200);
    const options = (await c.get('/v1/me/plan-options').expect(200)).body;
    expect(options.available).toBe(true);
    const pkg = options.packages.find((p: { code: string }) => p.code === (input.pkg ?? 'PART_BL'));
    const duration = options.durations.find(
      (d: { code: string }) => d.code === (input.durationCode ?? 'W3'),
    );
    const mode = input.mode ?? 'DAILY';
    await c
      .put('/v1/me/onboarding/steps/meals', {
        packageTemplateId: pkg.id,
        portionTier: input.tier ?? 'KCAL_2000',
      })
      .expect(200);
    await c.put('/v1/me/onboarding/steps/delivery-mode', { deliveryMode: mode }).expect(200);
    const codes = new Set(pkg.slots.map((s: { code: string }) => s.code));
    const periods = options.periods.filter(
      (p: { mode: string; slotCodes: string[] }) =>
        p.mode === mode && p.slotCodes.some((code) => codes.has(code)),
    );
    const windows = Object.fromEntries(
      periods
        .slice(0, 1)
        .map((p: { id: string; windows: { id: string }[] }) => [p.id, p.windows[0]!.id]),
    );
    await c.put('/v1/me/onboarding/steps/delivery-windows', { windows }).expect(200);
    await c
      .put('/v1/me/onboarding/steps/package', {
        durationId: duration.id,
        daysPerWeek: input.daysPerWeek ?? 5,
        promoCode: input.promoCode ?? null,
      })
      .expect(200);
    return {
      addressId: c.addressId,
      packageTemplateId: pkg.id as string,
      durationId: duration.id as string,
      portionTier: input.tier ?? 'KCAL_2000',
      deliveryMode: mode,
      daysPerWeek: input.daysPerWeek ?? 5,
      programId: null,
      windows,
      promoCode: input.promoCode ?? null,
    };
  };

  const ingredientId = async (sku: string) =>
    (await prisma().ingredient.findUniqueOrThrow({ where: { sku } })).id;

  return { customer, configure, ingredientId };
};

export type TPlanCustomer = Awaited<ReturnType<ReturnType<typeof planHelpers>['customer']>>;
