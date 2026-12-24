import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { loadCustomerSafetyProfile } from '../src/modules/menus/safety-data.js';
import { createTestApp } from './helpers.js';
import { createStaff, createVerifiedCustomer, WEB_ORIGIN } from './int-helpers.js';

let app: INestApplication;
let prisma: PrismaService;
const server = () => app.getHttpServer();
type TAgent = ReturnType<typeof request.agent>;
const as = (agent: TAgent) => ({
  get: (url: string) => agent.get(url).set('x-fp-client', 'admin'),
  post: (url: string) => agent.post(url).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
  put: (url: string) => agent.put(url).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
  patch: (url: string) => agent.patch(url).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
  delete: (url: string) => agent.delete(url).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
});
const tag = () => randomUUID().slice(0, 6).toUpperCase();
const ALL_CHECKS = {
  allergensReviewed: true,
  nutritionReviewed: true,
  packagingReviewed: true,
  foodSafetyReviewed: true,
};

let kitchen: ReturnType<typeof as>; // KITCHEN_MANAGER: ingredients, recipes, approve, allergens
let buyer: ReturnType<typeof as>; // PROCUREMENT_MANAGER: suppliers and prices
/** Category ids by name (rows created by migration 20261208090000). */
const categories = new Map<string, string>();
const OTHER = () => categories.get('Ostalo')!;

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  kitchen = as((await createStaff(app, ['KITCHEN_MANAGER'])).agent);
  buyer = as((await createStaff(app, ['PROCUREMENT_MANAGER'])).agent);
  for (const c of await prisma.ingredientCategory.findMany()) categories.set(c.name, c.id);
});
afterAll(async () => app?.close());

/** Ingredient + preferred supplier offer with one current price. */
/** Staff review of an ingredient's allergens (an empty list is an explicit "none"). */
const reviewAllergens = async (
  ingredientId: string,
  items: { allergenCode: string; relation: string }[] = [],
) =>
  kitchen
    .put(`/v1/admin/ingredients/${ingredientId}/allergens`)
    .send({ items, reason: 'Pregled deklaracije', confirmNone: items.length === 0 })
    .expect(200);

const ingredientWithPrice = async (
  t: string,
  input: {
    name: string;
    canonicalUnit: 'G' | 'ML' | 'PIECE';
    pieceWeightG?: string;
    densityGPerMl?: string;
    defaultEdibleYield?: string;
  },
  offer: { pack: string; unit: 'G' | 'KG' | 'ML' | 'L' | 'PIECE'; amount: string },
  supplierId: string,
) => {
  const ing = await kitchen
    .post('/v1/admin/ingredients')
    .send({
      sku: `IT-${t}-${input.name.toUpperCase().replace(/[^A-Z]/g, '')}`,
      categoryId: OTHER(),
      ...input,
    })
    .expect(201);
  await buyer
    .post(`/v1/admin/suppliers/${supplierId}/items`)
    .send({
      ingredientId: ing.body.id,
      packQuantity: offer.pack,
      packUnit: offer.unit,
      isPreferred: true,
      initialPrice: {
        amount: offer.amount,
        vatRatePercent: '10.00',
        validFrom: '2026-01-01T00:00:00.000Z',
      },
    })
    .expect(201);
  return ing.body.id as string;
};

const packagingWithPrice = async (t: string, unitAmount: string) => {
  const res = await buyer
    .post('/v1/admin/packaging')
    .send({
      code: `IT-${t}-BOX`,
      name: `Test posuda ${t}`,
      foodContactApproved: true,
      initialPrice: { unitAmount, vatRatePercent: '20.00', validFrom: '2026-01-01T00:00:00.000Z' },
    })
    .expect(201);
  return res.body.id as string;
};

const newSupplier = async (t: string) =>
  (
    await buyer
      .post('/v1/admin/suppliers')
      .send({ name: `IT dobavljač ${t}` })
      .expect(201)
  ).body.id as string;

const draftRecipe = async (name: string) => {
  const recipe = await kitchen
    .post('/v1/admin/recipes')
    .send({ name, mealCategory: 'LUNCH' })
    .expect(201);
  return { recipeId: recipe.body.id as string, versionId: recipe.body.versions[0].id as string };
};

describe('access control for the catalog', () => {
  it('support staff and customers cannot read the catalog; chefs cannot approve', async () => {
    const support = as((await createStaff(app, ['SUPPORT'])).agent);
    await support.get('/v1/admin/ingredients').expect(403);
    const { accessToken } = await createVerifiedCustomer(app);
    await request(server())
      .get('/v1/admin/recipes')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);

    const chef = as((await createStaff(app, ['CHEF'])).agent);
    await chef.get('/v1/admin/recipes').expect(200);
    await chef
      .post('/v1/admin/ingredients')
      .send({ sku: `IT-${tag()}`, name: 'X', categoryId: OTHER(), canonicalUnit: 'G' })
      .expect(403);
    const anyVersion = await prisma.recipeVersion.findFirstOrThrow();
    await chef
      .post(`/v1/admin/recipe-versions/${anyVersion.id}/approve`)
      .send({ checks: ALL_CHECKS })
      .expect(403);
  });
});

describe('Phase 2 exit check — approved recipe with exact ingredient and portion costs', () => {
  it('costs kg-, litre- and piece-priced ingredients, portions and packaging, then freezes a snapshot', async () => {
    const t = tag();
    const supplierId = await newSupplier(t);
    // 850.00 RSD / kg → 0.85 per g; edible yield 0.9
    const chicken = await ingredientWithPrice(
      t,
      { name: 'Piletina', canonicalUnit: 'G', defaultEdibleYield: '0.9' },
      { pack: '1', unit: 'KG', amount: '850.00' },
      supplierId,
    );
    // 1200.00 RSD / L → 1.20 per ml
    const oil = await ingredientWithPrice(
      t,
      { name: 'Ulje', canonicalUnit: 'ML' },
      { pack: '1', unit: 'L', amount: '1200.00' },
      supplierId,
    );
    // 540.00 RSD / 30 eggs → 18.00 per piece
    const eggs = await ingredientWithPrice(
      t,
      { name: 'Jaja', canonicalUnit: 'PIECE', pieceWeightG: '60' },
      { pack: '30', unit: 'PIECE', amount: '540.00' },
      supplierId,
    );
    const box = await packagingWithPrice(t, '25.5000');
    const bigBox = await packagingWithPrice(`${t}L`, '31.0000');

    const { versionId } = await draftRecipe(`Test činija ${t}`);
    await kitchen
      .put(`/v1/admin/recipe-versions/${versionId}`)
      .send({
        plannedServingCount: 4,
        yieldFactor: '1.0000',
        lines: [
          { ingredientId: chicken, quantity: '600', unit: 'G' },
          { ingredientId: oil, quantity: '30', unit: 'ML' },
          { ingredientId: eggs, quantity: '4', unit: 'PIECE' },
        ],
        steps: [{ instruction: 'Ispeći piletinu.', qualityCheck: 'Jezgro ≥ 75 °C' }],
        portions: [
          {
            tier: 'STANDARD',
            multiplier: '1.0000',
            packaging: [{ packagingSkuId: box, quantity: '1' }],
          },
          {
            tier: 'LARGE',
            multiplier: '1.5000',
            packaging: [{ packagingSkuId: bigBox, quantity: '1' }],
          },
        ],
      })
      .expect(200);

    const analysis = await kitchen
      .get(`/v1/admin/recipe-versions/${versionId}/analysis`)
      .expect(200);
    // 666.6667 + 36.0000 + 72.0000
    expect(analysis.body.batchFoodCost).toBe('674.6667');
    expect(analysis.body.lines.map((l: { cost: string }) => l.cost)).toEqual([
      '566.6667',
      '36.0000',
      '72.0000',
    ]);
    const byTier = Object.fromEntries(
      analysis.body.portions.map((p: { tier: string; materialCost: string }) => [
        p.tier,
        p.materialCost,
      ]),
    );
    expect(byTier).toEqual({ STANDARD: '194.17', LARGE: '284.00' });

    await kitchen.post(`/v1/admin/recipe-versions/${versionId}/submit`).expect(200);
    // Nobody reviewed these new ingredients' allergens: an empty list is not "allergen-free".
    expect(analysis.body.allergens.unreviewed).toEqual([`Jaja`, `Piletina`, `Ulje`].sort());
    const blocked = await kitchen
      .post(`/v1/admin/recipe-versions/${versionId}/approve`)
      .send({ checks: ALL_CHECKS })
      .expect(422);
    expect(blocked.body.fieldErrors.approval).toContain('ALLERGENS_UNREVIEWED');
    // An empty list needs an explicit confirmation.
    const unconfirmed = await kitchen
      .put(`/v1/admin/ingredients/${chicken}/allergens`)
      .send({ items: [], reason: 'Pregled deklaracije' })
      .expect(422);
    expect(unconfirmed.body.fieldErrors.items).toBeTruthy();
    await reviewAllergens(chicken);
    await reviewAllergens(oil);
    await reviewAllergens(eggs, [{ allergenCode: 'EGGS', relation: 'CONTAINS' }]);
    const reviewed = await kitchen.get(`/v1/admin/ingredients/${eggs}`).expect(200);
    expect(reviewed.body.allergensReviewedAt).not.toBeNull();
    const approved = await kitchen
      .post(`/v1/admin/recipe-versions/${versionId}/approve`)
      .send({ checks: ALL_CHECKS, note: 'IT odobrenje' })
      .expect(200);
    const after = await kitchen.get(`/v1/admin/recipe-versions/${versionId}/analysis`).expect(200);
    expect(after.body.allergens.contains).toEqual(['EGGS']);
    expect(after.body.allergens.unreviewed).toEqual([]);
    expect(approved.body.status).toBe('APPROVED');
    const snapshots = Object.fromEntries(
      approved.body.costSnapshots.map((s: { tier: string; materialCost: string }) => [
        s.tier,
        s.materialCost,
      ]),
    );
    expect(snapshots).toEqual({ STANDARD: '194.17', LARGE: '284.00' });

    // Approved content is frozen: API refuses, and the database refuses too.
    const edit = await kitchen
      .put(`/v1/admin/recipe-versions/${versionId}`)
      .send({ plannedServingCount: 5, yieldFactor: '1.0000', lines: [], steps: [], portions: [] })
      .expect(409);
    expect(edit.body.code).toBe('RECIPE_NOT_EDITABLE');
    await expect(
      prisma.recipeIngredient.updateMany({
        where: { recipeVersionId: versionId },
        data: { quantity: '1' },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.recipeCostSnapshot.deleteMany({ where: { recipeVersionId: versionId } }),
    ).rejects.toThrow();

    // Spec §20.4 #3: a supplier price rise changes live costing, not the historical snapshot.
    const supplier = await buyer.get(`/v1/admin/suppliers/${supplierId}`).expect(200);
    const chickenItem = supplier.body.items.find(
      (i: { ingredientId: string }) => i.ingredientId === chicken,
    );
    await buyer
      .post(`/v1/admin/supplier-items/${chickenItem.id}/prices`)
      .send({ amount: '935.00', vatRatePercent: '10.00' })
      .expect(201);
    const live = await kitchen.get(`/v1/admin/recipe-versions/${versionId}/analysis`).expect(200);
    // chicken: 666.6667 g × 0.935 = 623.3333 → batch 731.3333 → standard 182.8333 + 25.50
    expect(
      live.body.portions.find((p: { tier: string }) => p.tier === 'STANDARD').materialCost,
    ).toBe('208.33');
    const frozen = await kitchen.get(`/v1/admin/recipe-versions/${versionId}`).expect(200);
    expect(
      frozen.body.costSnapshots.find((s: { tier: string }) => s.tier === 'STANDARD').materialCost,
    ).toBe('194.17');

    // Price history is append-only and the closed price is kept.
    const history = (await buyer.get(`/v1/admin/suppliers/${supplierId}`)).body.items.find(
      (i: { id: string }) => i.id === chickenItem.id,
    ).priceHistory;
    expect(history.map((p: { amount: string }) => p.amount)).toEqual(['935.00', '850.00']);
    expect(history[1].validTo).not.toBeNull();
    await expect(
      prisma.supplierPrice.deleteMany({ where: { supplierIngredientId: chickenItem.id } }),
    ).rejects.toThrow();
  });

  it('seeds several approved demo recipes with complete costs', async () => {
    const approved = await prisma.recipeVersion.findMany({
      where: { status: 'APPROVED', recipe: { slug: { startsWith: 'demo-' } } },
      include: { costSnapshots: true },
    });
    expect(approved.length).toBeGreaterThanOrEqual(3);
    for (const v of approved) expect(v.costSnapshots.length).toBeGreaterThan(0);
  });
});

describe('recipe safeguards', () => {
  it('refuses unit conversions that need an unmeasured density', async () => {
    const t = tag();
    const flour = await kitchen
      .post('/v1/admin/ingredients')
      .send({
        sku: `IT-${t}-FLOUR`,
        name: 'Brašno',
        categoryId: categories.get('Žitarice'),
        canonicalUnit: 'G',
      })
      .expect(201);
    const { versionId } = await draftRecipe(`Test testo ${t}`);
    const res = await kitchen
      .put(`/v1/admin/recipe-versions/${versionId}`)
      .send({
        plannedServingCount: 1,
        yieldFactor: '1.0000',
        lines: [{ ingredientId: flour.body.id, quantity: '200', unit: 'ML' }],
        steps: [],
        portions: [{ tier: 'STANDARD', multiplier: '1.0000', packaging: [] }],
      })
      .expect(422);
    expect(res.body.fieldErrors['lines.0.unit'][0]).toMatch(/gustin/);
  });

  it('blocks approval without a price or a complete checklist, with reasons', async () => {
    const t = tag();
    const unpriced = await kitchen
      .post('/v1/admin/ingredients')
      .send({ sku: `IT-${t}-NOPRICE`, name: 'Bez cene', categoryId: OTHER(), canonicalUnit: 'G' })
      .expect(201);
    const box = await packagingWithPrice(t, '10.0000');
    const { versionId } = await draftRecipe(`Test bez cene ${t}`);
    await kitchen
      .put(`/v1/admin/recipe-versions/${versionId}`)
      .send({
        plannedServingCount: 1,
        yieldFactor: '1.0000',
        lines: [{ ingredientId: unpriced.body.id, quantity: '100', unit: 'G' }],
        steps: [],
        portions: [
          {
            tier: 'STANDARD',
            multiplier: '1.0000',
            packaging: [{ packagingSkuId: box, quantity: '1' }],
          },
        ],
      })
      .expect(200);
    await kitchen.post(`/v1/admin/recipe-versions/${versionId}/submit`).expect(200);
    const res = await kitchen
      .post(`/v1/admin/recipe-versions/${versionId}/approve`)
      .send({ checks: { ...ALL_CHECKS, allergensReviewed: false } })
      .expect(422);
    expect(res.body.code).toBe('APPROVAL_BLOCKED');
    expect(res.body.fieldErrors.approval).toEqual(
      expect.arrayContaining(['CHECKLIST_INCOMPLETE', 'COST_INCOMPLETE']),
    );
  });

  it('rejects sub-recipe cycles', async () => {
    const t = tag();
    const supplierId = await newSupplier(t);
    const yogurt = await ingredientWithPrice(
      t,
      { name: 'Jogurt', canonicalUnit: 'G' },
      { pack: '1', unit: 'KG', amount: '200.00' },
      supplierId,
    );
    const cup = await packagingWithPrice(t, '5.0000');
    const sauce = await draftRecipe(`Test sos ${t}`);
    const body = (lines: unknown[]) => ({
      plannedServingCount: 1,
      yieldFactor: '1.0000',
      lines,
      steps: [],
      portions: [
        {
          tier: 'STANDARD',
          multiplier: '1.0000',
          packaging: [{ packagingSkuId: cup, quantity: '1' }],
        },
      ],
    });
    await kitchen
      .put(`/v1/admin/recipe-versions/${sauce.versionId}`)
      .send(body([{ ingredientId: yogurt, quantity: '500', unit: 'G' }]))
      .expect(200);
    await reviewAllergens(yogurt, [{ allergenCode: 'MILK', relation: 'CONTAINS' }]);
    await kitchen.post(`/v1/admin/recipe-versions/${sauce.versionId}/submit`).expect(200);
    await kitchen
      .post(`/v1/admin/recipe-versions/${sauce.versionId}/approve`)
      .send({ checks: ALL_CHECKS })
      .expect(200);

    const bowl = await draftRecipe(`Test činija sa sosom ${t}`);
    await kitchen
      .put(`/v1/admin/recipe-versions/${bowl.versionId}`)
      .send(body([{ subRecipeVersionId: sauce.versionId, quantity: '50', unit: 'G' }]))
      .expect(200);
    await kitchen.post(`/v1/admin/recipe-versions/${bowl.versionId}/submit`).expect(200);
    await kitchen
      .post(`/v1/admin/recipe-versions/${bowl.versionId}/approve`)
      .send({ checks: ALL_CHECKS })
      .expect(200);

    // New sauce version that would use the bowl (which already uses the sauce).
    const v2 = await kitchen.post(`/v1/admin/recipes/${sauce.recipeId}/versions`).expect(201);
    const res = await kitchen
      .put(`/v1/admin/recipe-versions/${v2.body.id}`)
      .send(body([{ subRecipeVersionId: bowl.versionId, quantity: '10', unit: 'G' }]))
      .expect(422);
    expect(res.body.code).toBe('RECIPE_CYCLE');
  });
});

describe('customer food profile', () => {
  it('keeps allergens and exclusions separate, requires the policy, and is private', async () => {
    const a = await createVerifiedCustomer(app);
    const b = await createVerifiedCustomer(app);
    const oats = await prisma.ingredient.findFirstOrThrow({ where: { sku: 'DEMO-OATS' } });
    const authA = (r: request.Test) => r.set('Authorization', `Bearer ${a.accessToken}`);

    const missingPolicy = await authA(request(server()).put('/v1/me/food-profile')).send({
      allergenCodes: ['MILK'],
      excludedIngredients: [],
      acceptAllergenPolicy: false,
    });
    expect(missingPolicy.status).toBe(422);

    const saved = await authA(request(server()).put('/v1/me/food-profile'))
      .send({
        allergenCodes: ['MILK', 'NUTS'],
        excludedIngredients: [{ ingredientId: oats.id, reason: 'DISLIKE' }],
        acceptAllergenPolicy: true,
      })
      .expect(200);
    expect(saved.body.allergens.map((x: { code: string }) => x.code)).toEqual(['MILK', 'NUTS']);
    expect(saved.body.excludedIngredients[0].name).toBe(oats.name);
    expect(saved.body.allergenPolicyAcceptedAt).not.toBeNull();

    const other = await request(server())
      .get('/v1/me/food-profile')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .expect(200);
    expect(other.body.allergens).toEqual([]);
    const audit = await prisma.auditLog.findFirst({
      where: { action: 'customer.allergens.update', entityId: a.userId },
    });
    expect(audit).not.toBeNull();
    const publicList = await request(server()).get('/v1/public/allergens').expect(200);
    expect(publicList.body).toHaveLength(14);

    // Without a term the whole active list comes back (onboarding picture tiles), names only.
    const all = await authA(request(server()).get('/v1/catalog/ingredients')).expect(200);
    const active = await prisma.ingredient.count({ where: { isActive: true } });
    expect(all.body).toHaveLength(Math.min(active, 500));
    expect(Object.keys(all.body[0]).sort()).toEqual(['id', 'name']);
    const searched = await authA(
      request(server()).get('/v1/catalog/ingredients').query({ search: 'ovsene' }),
    ).expect(200);
    expect(searched.body.map((i: { id: string }) => i.id)).toContain(oats.id);
  });
});

describe('catalog structure (ADR 023)', () => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" fill="#F7E7A1"/></svg>';

  it('categories are data: create, rename, refuse duplicates, delete by moving ingredients', async () => {
    const t = tag();
    const created = await kitchen
      .post('/v1/admin/ingredient-categories')
      .send({ name: `Sosovi ${t}`, sortOrder: 5 })
      .expect(201);
    await kitchen
      .post('/v1/admin/ingredient-categories')
      .send({ name: `sosovi ${t}` })
      .expect(422);
    const renamed = await kitchen
      .patch(`/v1/admin/ingredient-categories/${created.body.id}`)
      .send({ name: `Sosovi i prelivi ${t}`, description: 'Gotovi sosovi' })
      .expect(200);
    expect(renamed.body).toMatchObject({ name: `Sosovi i prelivi ${t}`, ingredientCount: 0 });

    const ing = await kitchen
      .post('/v1/admin/ingredients')
      .send({
        sku: `IT-${t}-SOS`,
        name: `Pesto ${t}`,
        categoryId: created.body.id,
        canonicalUnit: 'G',
      })
      .expect(201);
    expect(ing.body.categoryName).toBe(`Sosovi i prelivi ${t}`);
    // Not empty: a target category is required, then the ingredient moves there.
    const refused = await kitchen
      .delete(`/v1/admin/ingredient-categories/${created.body.id}`)
      .expect(422);
    expect(refused.body.fieldErrors.moveToId).toBeTruthy();
    await kitchen
      .delete(`/v1/admin/ingredient-categories/${created.body.id}`)
      .query({ moveToId: OTHER() })
      .expect(204);
    const moved = await kitchen.get(`/v1/admin/ingredients/${ing.body.id}`).expect(200);
    expect(moved.body.categoryId).toBe(OTHER());
    const chef = as((await createStaff(app, ['CHEF'])).agent);
    await chef
      .post('/v1/admin/ingredient-categories')
      .send({ name: `X ${t}` })
      .expect(403);
  });

  it('ingredient pictures: safe SVG only, the upload wins, tiles show what staff mark', async () => {
    const t = tag();
    const bad = await kitchen
      .post('/v1/admin/ingredients')
      .send({
        sku: `IT-${t}-MAJ`,
        name: `Majonez ${t}`,
        categoryId: OTHER(),
        canonicalUnit: 'G',
        svgMarkup: '<svg viewBox="0 0 1 1" onload="alert(1)"></svg>',
      })
      .expect(422);
    expect(bad.body.fieldErrors.svgMarkup).toBeTruthy();
    const mayo = await kitchen
      .post('/v1/admin/ingredients')
      .send({
        sku: `IT-${t}-MAJ`,
        name: `Majonez ${t}`,
        categoryId: OTHER(),
        canonicalUnit: 'G',
        illustration: 'egg',
        svgMarkup: svg,
      })
      .expect(201);
    expect(mayo.body).toMatchObject({
      svgMarkup: svg,
      illustration: null,
      showInOnboarding: false,
    });

    const customer = await createVerifiedCustomer(app);
    const asCustomer = (r: request.Test) =>
      r.set('Authorization', `Bearer ${customer.accessToken}`);
    let tiles = await asCustomer(request(server()).get('/v1/catalog/exclusion-tiles')).expect(200);
    expect(tiles.body.some((x: { id: string }) => x.id === mayo.body.id)).toBe(false);
    await kitchen
      .patch(`/v1/admin/ingredients/${mayo.body.id}`)
      .send({ showInOnboarding: true, onboardingSortOrder: 1 })
      .expect(200);
    tiles = await asCustomer(request(server()).get('/v1/catalog/exclusion-tiles')).expect(200);
    expect(tiles.body.find((x: { id: string }) => x.id === mayo.body.id)).toEqual({
      id: mayo.body.id,
      name: `Majonez ${t}`,
      illustration: null,
      svgMarkup: svg,
      category: 'Ostalo',
    });
    // A tap on the tile is an ordinary ingredient exclusion.
    await asCustomer(request(server()).put('/v1/me/food-profile'))
      .send({
        allergenCodes: [],
        excludedIngredients: [{ ingredientId: mayo.body.id, reason: 'DISLIKE' }],
        acceptAllergenPolicy: false,
      })
      .expect(200);
    const profile = await loadCustomerSafetyProfile(prisma, customer.userId);
    expect(profile.excludedIngredientIds.has(mayo.body.id)).toBe(true);
  });

  it('suppliers: several contacts with one primary, company data', async () => {
    const t = tag();
    const created = await buyer
      .post('/v1/admin/suppliers')
      .send({
        name: `IT Mesara ${t}`,
        taxId: '100200300',
        registrationNumber: '20123456',
        address: 'Kralja Petra 1, Kragujevac',
        contacts: [
          { name: 'Ana Nabavka', role: 'Prodaja', email: 'ANA@example.test' },
          { name: 'Boban', phone: '+381601234567' },
        ],
      })
      .expect(201);
    expect(
      created.body.contacts.map((c: { name: string; isPrimary: boolean }) => [c.name, c.isPrimary]),
    ).toEqual([
      ['Ana Nabavka', true],
      ['Boban', false],
    ]);
    expect(created.body.contacts[0].email).toBe('ana@example.test');
    expect(created.body.registrationNumber).toBe('20123456');
    const boban = created.body.contacts[1].id as string;
    const swapped = await buyer
      .patch(`/v1/admin/supplier-contacts/${boban}`)
      .send({ name: 'Boban Petrović', isPrimary: true })
      .expect(200);
    expect(swapped.body.primaryContact.name).toBe('Boban Petrović');
    expect(swapped.body.contacts.filter((c: { isPrimary: boolean }) => c.isPrimary)).toHaveLength(
      1,
    );
    // Deleting the primary contact promotes the next one.
    const after = await buyer.delete(`/v1/admin/supplier-contacts/${boban}`).expect(200);
    expect(after.body.contacts).toHaveLength(1);
    expect(after.body.primaryContact.name).toBe('Ana Nabavka');
    await kitchen
      .post(`/v1/admin/suppliers/${created.body.id}/contacts`)
      .send({ name: 'X' })
      .expect(403);
    // A supplier without history is really deleted.
    expect((await buyer.delete(`/v1/admin/suppliers/${created.body.id}`).expect(200)).body).toEqual(
      {
        outcome: 'DELETED',
      },
    );
    await buyer.get(`/v1/admin/suppliers/${created.body.id}`).expect(404);
  });

  it('offers: own yield, cost chosen per edible gram, pack editable until ordered, archive with prices', async () => {
    const t = tag();
    const a = await newSupplier(`${t}A`);
    const b = await newSupplier(`${t}B`);
    const ing = await kitchen
      .post('/v1/admin/ingredients')
      .send({ sku: `IT-${t}-FILE`, name: `File ${t}`, categoryId: OTHER(), canonicalUnit: 'G' })
      .expect(201);
    const price = (amount: string) => ({
      amount,
      vatRatePercent: '10.00',
      validFrom: '2026-01-01T00:00:00.000Z',
    });
    // 800/kg at 70 % usable = 1.1429 per edible g; 900/kg at 90 % = 1.0000 per edible g.
    const cheap = await buyer
      .post(`/v1/admin/suppliers/${a}/items`)
      .send({
        ingredientId: ing.body.id,
        packQuantity: '1',
        packUnit: 'KG',
        edibleYield: '0.7',
        initialPrice: price('800.00'),
      })
      .expect(201);
    await buyer
      .post(`/v1/admin/suppliers/${b}/items`)
      .send({
        ingredientId: ing.body.id,
        packQuantity: '1',
        packUnit: 'KG',
        edibleYield: '0.9',
        initialPrice: price('900.00'),
      })
      .expect(201);
    await buyer
      .post(`/v1/admin/suppliers/${b}/items`)
      .send({ ingredientId: ing.body.id, packQuantity: '1', packUnit: 'KG', edibleYield: '1.5' })
      .expect(422);
    const detail = await kitchen.get(`/v1/admin/ingredients/${ing.body.id}`).expect(200);
    const used = detail.body.offers.find((o: { isUsedForCost: boolean }) => o.isUsedForCost);
    expect(used.supplierId).toBe(b);
    expect(used.edibleUnitCost).toBe('1.000000');
    expect(detail.body.unitCost).toBe('0.900000');

    const item = cheap.body.items[0];
    expect(item).toMatchObject({ edibleYield: '0.7', packEditable: true });
    const edited = await buyer
      .patch(`/v1/admin/supplier-items/${item.id}`)
      .send({ packQuantity: '2', packUnit: 'KG', edibleYield: '0.75' })
      .expect(200);
    expect(edited.body.items[0]).toMatchObject({ packQuantity: '2', edibleYield: '0.75' });

    // The offer has a price, so deleting archives it: hidden, history kept.
    await buyer.delete(`/v1/admin/supplier-items/${item.id}`).expect(200);
    const archived = await prisma.supplierIngredient.findUniqueOrThrow({ where: { id: item.id } });
    expect(archived.deletedAt).not.toBeNull();
    expect(await prisma.supplierPrice.count({ where: { supplierIngredientId: item.id } })).toBe(1);
    expect((await buyer.get(`/v1/admin/suppliers/${a}`).expect(200)).body.items).toHaveLength(0);
    // A supplier with price history is archived, not deleted.
    expect((await buyer.delete(`/v1/admin/suppliers/${a}`).expect(200)).body.outcome).toBe(
      'ARCHIVED',
    );
    const list = await buyer.get('/v1/admin/suppliers').expect(200);
    expect(list.body.some((s: { id: string }) => s.id === a)).toBe(false);
  });

  it('ingredient delete: refused while a recipe uses it, deleted when unused, archived with history', async () => {
    const t = tag();
    const supplierId = await newSupplier(t);
    const used = await ingredientWithPrice(
      t,
      { name: 'Krompir', canonicalUnit: 'G' },
      { pack: '1', unit: 'KG', amount: '90.00' },
      supplierId,
    );
    const { versionId } = await draftRecipe(`Pire ${t}`);
    await kitchen
      .put(`/v1/admin/recipe-versions/${versionId}`)
      .send({
        plannedServingCount: 1,
        yieldFactor: '1.0000',
        lines: [{ ingredientId: used, quantity: '200', unit: 'G' }],
        steps: [],
        portions: [{ tier: 'STANDARD', multiplier: '1.0000', packaging: [] }],
      })
      .expect(200);
    const refused = await kitchen.delete(`/v1/admin/ingredients/${used}`).expect(409);
    expect(refused.body.message).toContain(`Pire ${t}`);

    const unused = await kitchen
      .post('/v1/admin/ingredients')
      .send({ sku: `IT-${t}-TYPO`, name: 'Greška', categoryId: OTHER(), canonicalUnit: 'G' })
      .expect(201);
    expect(
      (await kitchen.delete(`/v1/admin/ingredients/${unused.body.id}`).expect(200)).body,
    ).toEqual({
      outcome: 'DELETED',
    });
    expect(await prisma.ingredient.findUnique({ where: { id: unused.body.id } })).toBeNull();

    // Out of the recipe, it still has a priced offer: archived and hidden from the catalog.
    await kitchen
      .put(`/v1/admin/recipe-versions/${versionId}`)
      .send({
        plannedServingCount: 1,
        yieldFactor: '1.0000',
        lines: [],
        steps: [],
        portions: [{ tier: 'STANDARD', multiplier: '1.0000', packaging: [] }],
      })
      .expect(200);
    expect((await kitchen.delete(`/v1/admin/ingredients/${used}`).expect(200)).body.outcome).toBe(
      'ARCHIVED',
    );
    await kitchen.get(`/v1/admin/ingredients/${used}`).expect(404);
    const search = await kitchen.get('/v1/admin/ingredients').query({ search: t }).expect(200);
    expect(search.body.items).toHaveLength(0);
  });
});

describe('recipe builder (ADR 024)', () => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#F7E7A1"/></svg>';

  it('recipe data and picture are editable; a recipe with only drafts can be deleted', async () => {
    const t = tag();
    const created = await kitchen
      .post('/v1/admin/recipes')
      .send({ name: `Banana ${t}`, mealCategory: 'SNACK', illustration: 'banana' })
      .expect(201);
    expect(created.body).toMatchObject({ illustration: 'banana', canDelete: true });
    await kitchen
      .patch(`/v1/admin/recipes/${created.body.id}`)
      .send({ svgMarkup: '<svg viewBox="0 0 1 1"><script>x</script></svg>' })
      .expect(422);
    const updated = await kitchen
      .patch(`/v1/admin/recipes/${created.body.id}`)
      .send({ name: `Banana i jabuka ${t}`, description: 'Voćna užina', svgMarkup: svg })
      .expect(200);
    expect(updated.body).toMatchObject({
      name: `Banana i jabuka ${t}`,
      description: 'Voćna užina',
      illustration: null,
      svgMarkup: svg,
      mealCategory: 'SNACK',
    });
    const chef = as((await createStaff(app, ['SUPPORT'])).agent);
    await chef.delete(`/v1/admin/recipes/${created.body.id}`).expect(403);
    // The only version cannot be discarded on its own.
    await kitchen.delete(`/v1/admin/recipe-versions/${created.body.versions[0].id}`).expect(409);
    await kitchen.delete(`/v1/admin/recipes/${created.body.id}`).expect(204);
    await kitchen.get(`/v1/admin/recipes/${created.body.id}`).expect(404);
  });

  it('lines carry pictures; submitted recipes are not deleted; a new draft can be discarded', async () => {
    const t = tag();
    const supplierId = await newSupplier(t);
    const banana = await ingredientWithPrice(
      t,
      { name: 'Banana', canonicalUnit: 'PIECE', pieceWeightG: '120' },
      { pack: '10', unit: 'PIECE', amount: '200.00' },
      supplierId,
    );
    await kitchen
      .patch(`/v1/admin/ingredients/${banana}`)
      .send({ illustration: 'banana' })
      .expect(200);
    await reviewAllergens(banana);
    const box = await packagingWithPrice(t, '10.0000');
    const { recipeId, versionId } = await draftRecipe(`Užina ${t}`);
    const saved = await kitchen
      .put(`/v1/admin/recipe-versions/${versionId}`)
      .send({
        plannedServingCount: 1,
        yieldFactor: '1.0000',
        lines: [{ ingredientId: banana, quantity: '1', unit: 'PIECE' }],
        steps: [],
        portions: [
          {
            tier: 'STANDARD',
            multiplier: '1.0000',
            packaging: [{ packagingSkuId: box, quantity: '1' }],
          },
        ],
      })
      .expect(200);
    expect(saved.body.lines[0]).toMatchObject({ illustration: 'banana', defaultEdibleYield: '1' });
    expect(saved.body.canDiscard).toBe(false);

    await kitchen.post(`/v1/admin/recipe-versions/${versionId}/submit`).expect(200);
    const refused = await kitchen.delete(`/v1/admin/recipes/${recipeId}`).expect(409);
    expect(refused.body.message).toContain('Povucite');
    await kitchen
      .post(`/v1/admin/recipe-versions/${versionId}/approve`)
      .send({ checks: ALL_CHECKS })
      .expect(200);

    const v2 = await kitchen.post(`/v1/admin/recipes/${recipeId}/versions`).expect(201);
    expect(v2.body.canDiscard).toBe(true);
    const after = await kitchen.delete(`/v1/admin/recipe-versions/${v2.body.id}`).expect(200);
    expect(after.body.versions.map((v: { status: string }) => v.status)).toEqual(['APPROVED']);
    expect(after.body.canDelete).toBe(false);
  });
});
