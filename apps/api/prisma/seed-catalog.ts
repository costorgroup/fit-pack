// Demo food catalog (development only). Fictional suppliers and prices, generic nutrition
// estimates — clearly labelled DEMO and NOT verified data. Idempotent by SKU/code/slug.
import { type PrismaClient } from '../src/generated/prisma/client.js';
import {
  approvalProblems,
  approveVersion,
  analyzeRecipeVersion,
} from '../src/modules/catalog/recipe-analysis.js';

type TUnit = 'G' | 'KG' | 'ML' | 'L' | 'PIECE';
type TNutrition = {
  basis: 'PER_100G' | 'PER_100ML' | 'PER_PIECE';
  kcal: number;
  fat: number;
  sat: number;
  carbs: number;
  sugars: number;
  fiber: number;
  protein: number;
  salt: number;
};

const PRICE_FROM = new Date('2026-11-01T00:00:00.000Z');
const NUTRITION_SOURCE = 'Generička referentna vrednost (DEMO) — zameniti proverenim izvorom';

const SUPPLIERS = {
  meat: { name: 'DEMO Veleprodaja mesa', leadTimeDays: 1 },
  meatBulk: { name: 'DEMO Hladnjača (rinfuza)', leadTimeDays: 2 },
  dairy: { name: 'DEMO Mlekara', leadTimeDays: 1 },
  dry: { name: 'DEMO Bakalnica na veliko', leadTimeDays: 2 },
  produce: { name: 'DEMO Zelena pijaca', leadTimeDays: 1 },
  pack: { name: 'DEMO Ambalaža', leadTimeDays: 5 },
} as const;
type TSupplierKey = keyof typeof SUPPLIERS;

type TIngredientSeed = {
  sku: string;
  name: string;
  category:
    | 'MEAT_FISH'
    | 'DAIRY_EGGS'
    | 'GRAINS'
    | 'VEGETABLES'
    | 'FRUIT'
    | 'NUTS_SEEDS'
    | 'OILS_FATS'
    | 'SPICES_CONDIMENTS'
    | 'OTHER';
  canonicalUnit: 'G' | 'ML' | 'PIECE';
  density?: string;
  pieceWeight?: string;
  yield?: string;
  aliases?: string[];
  allergens?: {
    code: string;
    relation: 'CONTAINS' | 'MAY_CONTAIN' | 'CROSS_CONTACT_RISK';
    evidence: string;
  }[];
  nutrition?: TNutrition;
  offers: {
    supplier: TSupplierKey;
    pack: string;
    unit: TUnit;
    price: string;
    preferred?: boolean;
  }[];
};

const n = (
  basis: TNutrition['basis'],
  kcal: number,
  fat: number,
  sat: number,
  carbs: number,
  sugars: number,
  fiber: number,
  protein: number,
  salt: number,
): TNutrition => ({ basis, kcal, fat, sat, carbs, sugars, fiber, protein, salt });

/** Demo SKU → food group created by migration 20261203090000. */
/** Built-in picture per demo ingredient; these become the onboarding tiles (ADR 023). */
const SEED_PICTURES: Record<string, string> = {
  'DEMO-CHICKEN-BREAST': 'drumstick',
  'DEMO-QUINOA': 'grainBowl',
  'DEMO-AVOCADO': 'avocado',
  'DEMO-CHERRY-TOMATO': 'tomato',
  'DEMO-SPINACH': 'spinach',
  'DEMO-YOGURT': 'yogurt',
  'DEMO-GARLIC': 'garlic',
  'DEMO-DILL': 'herbs',
  'DEMO-LEMON': 'lemon',
  'DEMO-OATS': 'oats',
  'DEMO-MILK': 'milk',
  'DEMO-BANANA': 'banana',
  'DEMO-HONEY': 'honey',
  'DEMO-WALNUTS': 'walnut',
  'DEMO-CINNAMON': 'cinnamon',
  'DEMO-TURKEY': 'roast',
};

/** Built-in picture per demo recipe (cards in the recipe list and menu builder, ADR 024). */
const RECIPE_PICTURES: Record<string, string> = {
  'demo-jogurt-sos': 'yogurt',
  'demo-piletina-kinoa-avokado': 'protein',
  'demo-ovsena-kasa': 'oats',
  'demo-kinoa-salata': 'salad',
  'demo-piletina-spanac': 'drumstick',
  'demo-topla-kinoa-povrce': 'grainBowl',
  'demo-jogurt-ovas': 'bowl',
  'demo-jogurt-banana': 'banana',
  'demo-banana-orasi': 'walnut',
  'demo-curetina-nacrt': 'roast',
};

/** Seed category codes → the category rows created by migration 20261208090000. */
const CATEGORY_NAMES = {
  MEAT_FISH: 'Meso i riba',
  DAIRY_EGGS: 'Mleko i jaja',
  GRAINS: 'Žitarice',
  VEGETABLES: 'Povrće',
  FRUIT: 'Voće',
  NUTS_SEEDS: 'Orašasti plodovi i semenke',
  OILS_FATS: 'Ulja i masti',
  SPICES_CONDIMENTS: 'Začini i dodaci',
  OTHER: 'Ostalo',
} as const;

const INGREDIENTS: TIngredientSeed[] = [
  {
    sku: 'DEMO-CHICKEN-BREAST',
    name: 'Pileći file',
    category: 'MEAT_FISH',
    canonicalUnit: 'G',
    yield: '0.95',
    aliases: ['piletina', 'pileća prsa'],
    nutrition: n('PER_100G', 120, 2.6, 0.6, 0, 0, 0, 22.5, 0.17),
    offers: [
      { supplier: 'meat', pack: '1', unit: 'KG', price: '849.00', preferred: true },
      { supplier: 'meatBulk', pack: '5', unit: 'KG', price: '4100.00' },
    ],
  },
  {
    sku: 'DEMO-QUINOA',
    name: 'Kinoa',
    category: 'GRAINS',
    canonicalUnit: 'G',
    allergens: [
      {
        code: 'GLUTEN',
        relation: 'MAY_CONTAIN',
        evidence: 'DEMO: deklaracija dobavljača „može sadržati tragove glutena“',
      },
    ],
    nutrition: n('PER_100G', 368, 6.1, 0.7, 64.2, 0, 7, 14.1, 0.01),
    offers: [{ supplier: 'dry', pack: '500', unit: 'G', price: '399.00', preferred: true }],
  },
  {
    sku: 'DEMO-AVOCADO',
    name: 'Avokado',
    category: 'FRUIT',
    canonicalUnit: 'PIECE',
    pieceWeight: '200',
    yield: '0.70',
    nutrition: n('PER_100G', 160, 14.7, 2.1, 8.5, 0.7, 6.7, 2, 0.02),
    offers: [{ supplier: 'produce', pack: '1', unit: 'PIECE', price: '129.00', preferred: true }],
  },
  {
    sku: 'DEMO-CHERRY-TOMATO',
    name: 'Čeri paradajz',
    category: 'VEGETABLES',
    canonicalUnit: 'G',
    nutrition: n('PER_100G', 18, 0.2, 0, 3.9, 2.6, 1.2, 0.9, 0.01),
    offers: [{ supplier: 'produce', pack: '250', unit: 'G', price: '179.00', preferred: true }],
  },
  {
    sku: 'DEMO-SPINACH',
    name: 'Baby spanać',
    category: 'VEGETABLES',
    canonicalUnit: 'G',
    nutrition: n('PER_100G', 23, 0.4, 0.1, 3.6, 0.4, 2.2, 2.9, 0.2),
    offers: [{ supplier: 'produce', pack: '200', unit: 'G', price: '189.00', preferred: true }],
  },
  {
    sku: 'DEMO-OLIVE-OIL',
    name: 'Maslinovo ulje ekstra devičansko',
    category: 'OILS_FATS',
    canonicalUnit: 'ML',
    density: '0.9100',
    nutrition: n('PER_100G', 884, 100, 14, 0, 0, 0, 0, 0),
    offers: [{ supplier: 'dry', pack: '1', unit: 'L', price: '1499.00', preferred: true }],
  },
  {
    sku: 'DEMO-SALT',
    name: 'So',
    category: 'SPICES_CONDIMENTS',
    canonicalUnit: 'G',
    nutrition: n('PER_100G', 0, 0, 0, 0, 0, 0, 0, 100),
    offers: [{ supplier: 'dry', pack: '1', unit: 'KG', price: '59.00', preferred: true }],
  },
  {
    sku: 'DEMO-BLACK-PEPPER',
    name: 'Crni biber, mleveni',
    category: 'SPICES_CONDIMENTS',
    canonicalUnit: 'G',
    nutrition: n('PER_100G', 251, 3.3, 1.4, 64, 0.6, 25.3, 10.4, 0.05),
    offers: [{ supplier: 'dry', pack: '50', unit: 'G', price: '249.00', preferred: true }],
  },
  {
    sku: 'DEMO-YOGURT',
    name: 'Jogurt 2,8% m.m.',
    category: 'DAIRY_EGGS',
    canonicalUnit: 'G',
    allergens: [{ code: 'MILK', relation: 'CONTAINS', evidence: 'DEMO: deklaracija proizvoda' }],
    nutrition: n('PER_100G', 61, 2.8, 1.8, 4.7, 4.7, 0, 3.5, 0.11),
    offers: [{ supplier: 'dairy', pack: '1', unit: 'KG', price: '219.00', preferred: true }],
  },
  {
    sku: 'DEMO-GARLIC',
    name: 'Beli luk',
    category: 'VEGETABLES',
    canonicalUnit: 'G',
    yield: '0.85',
    nutrition: n('PER_100G', 149, 0.5, 0.1, 33, 1, 2.1, 6.4, 0.04),
    offers: [{ supplier: 'produce', pack: '100', unit: 'G', price: '69.00', preferred: true }],
  },
  {
    sku: 'DEMO-DILL',
    name: 'Mirođija, sveža',
    category: 'SPICES_CONDIMENTS',
    canonicalUnit: 'G',
    yield: '0.80',
    nutrition: n('PER_100G', 43, 1.1, 0.1, 7, 0, 2.1, 3.5, 0.15),
    offers: [{ supplier: 'produce', pack: '50', unit: 'G', price: '99.00', preferred: true }],
  },
  {
    sku: 'DEMO-LEMON',
    name: 'Limun',
    category: 'FRUIT',
    canonicalUnit: 'PIECE',
    pieceWeight: '120',
    yield: '0.45',
    nutrition: n('PER_100G', 29, 0.3, 0, 9.3, 2.5, 2.8, 1.1, 0),
    offers: [{ supplier: 'produce', pack: '1', unit: 'PIECE', price: '35.00', preferred: true }],
  },
  {
    sku: 'DEMO-OATS',
    name: 'Ovsene pahuljice',
    category: 'GRAINS',
    canonicalUnit: 'G',
    allergens: [
      { code: 'GLUTEN', relation: 'CONTAINS', evidence: 'DEMO: ovas je žitarica sa glutenom' },
    ],
    nutrition: n('PER_100G', 379, 6.5, 1.1, 67.7, 1, 10.1, 13.2, 0.01),
    offers: [{ supplier: 'dry', pack: '500', unit: 'G', price: '179.00', preferred: true }],
  },
  {
    sku: 'DEMO-MILK',
    name: 'Mleko 2,8% m.m.',
    category: 'DAIRY_EGGS',
    canonicalUnit: 'ML',
    density: '1.0300',
    allergens: [{ code: 'MILK', relation: 'CONTAINS', evidence: 'DEMO: deklaracija proizvoda' }],
    nutrition: n('PER_100ML', 58, 2.8, 1.8, 4.8, 4.8, 0, 3.3, 0.1),
    offers: [{ supplier: 'dairy', pack: '1', unit: 'L', price: '159.00', preferred: true }],
  },
  {
    sku: 'DEMO-BANANA',
    name: 'Banana',
    category: 'FRUIT',
    canonicalUnit: 'G',
    pieceWeight: '120',
    yield: '0.65',
    nutrition: n('PER_100G', 89, 0.3, 0.1, 22.8, 12.2, 2.6, 1.1, 0),
    offers: [{ supplier: 'produce', pack: '1', unit: 'KG', price: '199.00', preferred: true }],
  },
  {
    sku: 'DEMO-HONEY',
    name: 'Med',
    category: 'OTHER',
    canonicalUnit: 'G',
    nutrition: n('PER_100G', 304, 0, 0, 82.4, 82.1, 0.2, 0.3, 0.01),
    offers: [{ supplier: 'dry', pack: '450', unit: 'G', price: '899.00', preferred: true }],
  },
  {
    sku: 'DEMO-WALNUTS',
    name: 'Orah, očišćen',
    category: 'NUTS_SEEDS',
    canonicalUnit: 'G',
    allergens: [{ code: 'NUTS', relation: 'CONTAINS', evidence: 'DEMO: orašasti plod' }],
    nutrition: n('PER_100G', 654, 65.2, 6.1, 13.7, 2.6, 6.7, 15.2, 0),
    offers: [{ supplier: 'dry', pack: '200', unit: 'G', price: '549.00', preferred: true }],
  },
  {
    sku: 'DEMO-CINNAMON',
    name: 'Cimet, mleveni',
    category: 'SPICES_CONDIMENTS',
    canonicalUnit: 'G',
    nutrition: n('PER_100G', 247, 1.2, 0.3, 80.6, 2.2, 53.1, 4, 0.03),
    offers: [{ supplier: 'dry', pack: '40', unit: 'G', price: '149.00', preferred: true }],
  },
  // Deliberately without a price, so the draft recipe below shows a costing issue.
  {
    sku: 'DEMO-TURKEY',
    name: 'Ćureći file',
    category: 'MEAT_FISH',
    canonicalUnit: 'G',
    nutrition: n('PER_100G', 114, 1.5, 0.4, 0, 0, 0, 24, 0.15),
    offers: [],
  },
];

const PACKAGING = [
  { code: 'DEMO-BOX-750', name: 'Kraft posuda 750 ml', material: 'Karton + PLA', price: '24.5000' },
  {
    code: 'DEMO-BOX-1000',
    name: 'Kraft posuda 1000 ml',
    material: 'Karton + PLA',
    price: '29.9000',
  },
  { code: 'DEMO-LID', name: 'Poklopac za kraft posudu', material: 'rPET', price: '6.2000' },
  { code: 'DEMO-CUP-120', name: 'Čašica za sos 120 ml', material: 'PP', price: '7.8000' },
];

type TLine = {
  sku?: string;
  sub?: string;
  qty: string;
  unit: TUnit;
  yield?: string;
  stage?: string;
  optional?: boolean;
};
type TRecipeSeed = {
  slug: string;
  name: string;
  description: string;
  mealCategory: 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK' | 'COMPONENT';
  servings: number;
  yieldFactor: string;
  prepMinutes: number;
  storage: string;
  reheating?: string;
  lines: TLine[];
  steps: { text: string; minutes?: number; temp?: number; qc?: string }[];
  portions: {
    tier: 'STANDARD' | 'LARGE';
    multiplier: string;
    weight: string;
    packaging: { code: string; qty: string }[];
  }[];
  approve: boolean;
};

const RECIPES: TRecipeSeed[] = [
  {
    slug: 'demo-jogurt-sos',
    name: 'Jogurt-sos sa mirođijom (DEMO)',
    mealCategory: 'COMPONENT',
    description: 'Hladni sos od jogurta, belog luka i limuna. Pod-recept za činije.',
    servings: 10,
    yieldFactor: '1.0000',
    prepMinutes: 15,
    storage: 'Čuvati na 0–4 °C.',
    lines: [
      { sku: 'DEMO-YOGURT', qty: '1000', unit: 'G' },
      { sku: 'DEMO-GARLIC', qty: '20', unit: 'G' },
      { sku: 'DEMO-LEMON', qty: '50', unit: 'G', stage: 'sok' },
      { sku: 'DEMO-DILL', qty: '12', unit: 'G' },
      { sku: 'DEMO-SALT', qty: '6', unit: 'G' },
    ],
    steps: [
      { text: 'Beli luk i mirođiju sitno iseckati, iscediti limun.', minutes: 8 },
      {
        text: 'Sjediniti sa jogurtom i solju, ohladiti.',
        minutes: 5,
        temp: 4,
        qc: 'Temperatura sosa ≤ 4 °C pre porcionisanja.',
      },
    ],
    portions: [
      {
        tier: 'STANDARD',
        multiplier: '1.0000',
        weight: '100',
        packaging: [{ code: 'DEMO-CUP-120', qty: '1' }],
      },
    ],
    approve: true,
  },
  {
    slug: 'demo-piletina-kinoa-avokado',
    name: 'Piletina, kinoa i avokado (DEMO)',
    mealCategory: 'LUNCH',
    description:
      'Činija sa grilovanom piletinom, kinoom, avokadom, čeri paradajzom i jogurt-sosom.',
    servings: 4,
    yieldFactor: '1.1500',
    prepMinutes: 45,
    storage: 'Čuvati na 0–4 °C.',
    reheating: 'Piletinu i kinou podgrejati; povrće i sos servirati hladno.',
    lines: [
      { sku: 'DEMO-CHICKEN-BREAST', qty: '720', unit: 'G', stage: 'meso' },
      { sku: 'DEMO-QUINOA', qty: '240', unit: 'G', stage: 'prilog' },
      { sku: 'DEMO-AVOCADO', qty: '280', unit: 'G', stage: 'povrće' },
      { sku: 'DEMO-CHERRY-TOMATO', qty: '200', unit: 'G', stage: 'povrće' },
      { sku: 'DEMO-SPINACH', qty: '120', unit: 'G', stage: 'povrće' },
      { sku: 'DEMO-OLIVE-OIL', qty: '40', unit: 'ML' },
      { sku: 'DEMO-SALT', qty: '6', unit: 'G' },
      { sku: 'DEMO-BLACK-PEPPER', qty: '2', unit: 'G' },
      { sub: 'demo-jogurt-sos', qty: '160', unit: 'G', stage: 'sos' },
    ],
    steps: [
      { text: 'Kinou isprati i kuvati u dvostrukoj količini vode 15 minuta.', minutes: 20 },
      {
        text: 'Piletinu začiniti i grilovati.',
        minutes: 14,
        temp: 200,
        qc: 'Temperatura u jezgru ≥ 75 °C.',
      },
      {
        text: 'Ohladiti, porcionisati sa povrćem; sos posebno u čašici.',
        minutes: 10,
        qc: 'Hlađenje do ≤ 4 °C u roku od 2 sata.',
      },
    ],
    portions: [
      {
        tier: 'STANDARD',
        multiplier: '1.0000',
        weight: '420',
        packaging: [
          { code: 'DEMO-BOX-750', qty: '1' },
          { code: 'DEMO-LID', qty: '1' },
        ],
      },
      {
        tier: 'LARGE',
        multiplier: '1.4000',
        weight: '590',
        packaging: [
          { code: 'DEMO-BOX-1000', qty: '1' },
          { code: 'DEMO-LID', qty: '1' },
        ],
      },
    ],
    approve: true,
  },
  {
    slug: 'demo-ovsena-kasa',
    name: 'Ovsena kaša sa bananom i orasima (DEMO)',
    mealCategory: 'BREAKFAST',
    description: 'Ovsena kaša na mleku sa bananom, medom, orasima i cimetom.',
    servings: 4,
    yieldFactor: '0.9500',
    prepMinutes: 15,
    storage: 'Čuvati na 0–4 °C.',
    reheating: 'Može se jesti hladno ili podgrejati.',
    lines: [
      { sku: 'DEMO-OATS', qty: '320', unit: 'G' },
      { sku: 'DEMO-MILK', qty: '1', unit: 'L' },
      { sku: 'DEMO-BANANA', qty: '480', unit: 'G' },
      { sku: 'DEMO-HONEY', qty: '60', unit: 'G' },
      { sku: 'DEMO-WALNUTS', qty: '40', unit: 'G', optional: true, stage: 'posip' },
      { sku: 'DEMO-CINNAMON', qty: '4', unit: 'G' },
    ],
    steps: [
      { text: 'Pahuljice kuvati u mleku 5 minuta uz mešanje.', minutes: 8 },
      {
        text: 'Dodati med i cimet, ohladiti, porcionisati; bananu i orahe dodati na vrh.',
        minutes: 7,
        qc: 'Hlađenje do ≤ 4 °C u roku od 2 sata.',
      },
    ],
    portions: [
      {
        tier: 'STANDARD',
        multiplier: '1.0000',
        weight: '400',
        packaging: [
          { code: 'DEMO-BOX-750', qty: '1' },
          { code: 'DEMO-LID', qty: '1' },
        ],
      },
    ],
    approve: true,
  },
  {
    slug: 'demo-kinoa-salata',
    name: 'Salata od kinoe i avokada (DEMO)',
    mealCategory: 'LUNCH',
    description: 'Vegetarijanska činija: kinoa, avokado, čeri paradajz, spanać i limun.',
    servings: 4,
    yieldFactor: '1.2000',
    prepMinutes: 30,
    storage: 'Čuvati na 0–4 °C.',
    reheating: 'Služi se hladno.',
    lines: [
      { sku: 'DEMO-QUINOA', qty: '280', unit: 'G', stage: 'prilog' },
      { sku: 'DEMO-AVOCADO', qty: '320', unit: 'G', stage: 'povrće' },
      { sku: 'DEMO-CHERRY-TOMATO', qty: '240', unit: 'G', stage: 'povrće' },
      { sku: 'DEMO-SPINACH', qty: '120', unit: 'G', stage: 'povrće' },
      { sku: 'DEMO-LEMON', qty: '60', unit: 'G', stage: 'preliv' },
      { sku: 'DEMO-OLIVE-OIL', qty: '40', unit: 'ML', stage: 'preliv' },
      { sku: 'DEMO-SALT', qty: '5', unit: 'G' },
    ],
    steps: [
      {
        text: 'Kinou skuvati i ohladiti.',
        minutes: 20,
        qc: 'Hlađenje do ≤ 4 °C u roku od 2 sata.',
      },
      { text: 'Povrće iseckati, sjediniti sa kinoom i prelivom.', minutes: 10 },
    ],
    portions: [
      {
        tier: 'STANDARD',
        multiplier: '1.0000',
        weight: '380',
        packaging: [
          { code: 'DEMO-BOX-750', qty: '1' },
          { code: 'DEMO-LID', qty: '1' },
        ],
      },
    ],
    approve: true,
  },
  {
    slug: 'demo-piletina-spanac',
    name: 'Piletina sa spanaćem i limunom (DEMO)',
    mealCategory: 'DINNER',
    description: 'Pečena pileća prsa sa sotiranim spanaćem, belim lukom i limunom.',
    servings: 4,
    yieldFactor: '0.8500',
    prepMinutes: 35,
    storage: 'Čuvati na 0–4 °C.',
    reheating: 'Podgrejati do najmanje 75 °C u jezgru.',
    lines: [
      { sku: 'DEMO-CHICKEN-BREAST', qty: '640', unit: 'G', stage: 'meso' },
      { sku: 'DEMO-SPINACH', qty: '320', unit: 'G', stage: 'povrće' },
      { sku: 'DEMO-GARLIC', qty: '20', unit: 'G' },
      { sku: 'DEMO-LEMON', qty: '60', unit: 'G' },
      { sku: 'DEMO-OLIVE-OIL', qty: '30', unit: 'ML' },
      { sku: 'DEMO-SALT', qty: '6', unit: 'G' },
      { sku: 'DEMO-BLACK-PEPPER', qty: '2', unit: 'G' },
    ],
    steps: [
      { text: 'Piletinu ispeći.', minutes: 18, temp: 200, qc: 'Temperatura u jezgru ≥ 75 °C.' },
      {
        text: 'Spanać kratko propržiti sa belim lukom, porcionisati i ohladiti.',
        minutes: 10,
        qc: 'Hlađenje do ≤ 4 °C u roku od 2 sata.',
      },
    ],
    portions: [
      {
        tier: 'STANDARD',
        multiplier: '1.0000',
        weight: '320',
        packaging: [
          { code: 'DEMO-BOX-750', qty: '1' },
          { code: 'DEMO-LID', qty: '1' },
        ],
      },
    ],
    approve: true,
  },
  {
    slug: 'demo-topla-kinoa-povrce',
    name: 'Topla kinoa sa povrćem (DEMO)',
    mealCategory: 'DINNER',
    description: 'Veganska večera: kinoa sa spanaćem, čeri paradajzom i belim lukom.',
    servings: 4,
    yieldFactor: '1.1500',
    prepMinutes: 25,
    storage: 'Čuvati na 0–4 °C.',
    reheating: 'Podgrejati 2 minuta u mikrotalasnoj.',
    lines: [
      { sku: 'DEMO-QUINOA', qty: '300', unit: 'G' },
      { sku: 'DEMO-SPINACH', qty: '200', unit: 'G' },
      { sku: 'DEMO-CHERRY-TOMATO', qty: '240', unit: 'G' },
      { sku: 'DEMO-GARLIC', qty: '15', unit: 'G' },
      { sku: 'DEMO-OLIVE-OIL', qty: '30', unit: 'ML' },
      { sku: 'DEMO-SALT', qty: '5', unit: 'G' },
    ],
    steps: [
      {
        text: 'Kinou skuvati, povrće dinstati, sjediniti i ohladiti.',
        minutes: 25,
        qc: 'Hlađenje do ≤ 4 °C u roku od 2 sata.',
      },
    ],
    portions: [
      {
        tier: 'STANDARD',
        multiplier: '1.0000',
        weight: '350',
        packaging: [
          { code: 'DEMO-BOX-750', qty: '1' },
          { code: 'DEMO-LID', qty: '1' },
        ],
      },
    ],
    approve: true,
  },
  {
    slug: 'demo-jogurt-ovas',
    name: 'Jogurt sa ovsenim pahuljicama i bananom (DEMO)',
    mealCategory: 'BREAKFAST',
    description: 'Gusti jogurt sa ovsenim pahuljicama, bananom i medom.',
    servings: 4,
    yieldFactor: '1.0000',
    prepMinutes: 10,
    storage: 'Čuvati na 0–4 °C.',
    reheating: 'Služi se hladno.',
    lines: [
      { sku: 'DEMO-YOGURT', qty: '800', unit: 'G' },
      { sku: 'DEMO-OATS', qty: '160', unit: 'G' },
      { sku: 'DEMO-BANANA', qty: '400', unit: 'G' },
      { sku: 'DEMO-HONEY', qty: '40', unit: 'G' },
    ],
    steps: [
      { text: 'Sjediniti, porcionisati i ohladiti.', minutes: 10, qc: 'Temperatura ≤ 4 °C.' },
    ],
    portions: [
      {
        tier: 'STANDARD',
        multiplier: '1.0000',
        weight: '350',
        packaging: [
          { code: 'DEMO-BOX-750', qty: '1' },
          { code: 'DEMO-LID', qty: '1' },
        ],
      },
    ],
    approve: true,
  },
  {
    slug: 'demo-jogurt-banana',
    name: 'Jogurt sa bananom i cimetom (DEMO)',
    mealCategory: 'SNACK',
    description: 'Lagana užina: jogurt, banana, med i cimet.',
    servings: 4,
    yieldFactor: '1.0000',
    prepMinutes: 5,
    storage: 'Čuvati na 0–4 °C.',
    lines: [
      { sku: 'DEMO-YOGURT', qty: '600', unit: 'G' },
      { sku: 'DEMO-BANANA', qty: '240', unit: 'G' },
      { sku: 'DEMO-HONEY', qty: '20', unit: 'G' },
      { sku: 'DEMO-CINNAMON', qty: '2', unit: 'G' },
    ],
    steps: [{ text: 'Sjediniti i porcionisati.', minutes: 5, qc: 'Temperatura ≤ 4 °C.' }],
    portions: [
      {
        tier: 'STANDARD',
        multiplier: '1.0000',
        weight: '215',
        packaging: [
          { code: 'DEMO-BOX-750', qty: '1' },
          { code: 'DEMO-LID', qty: '1' },
        ],
      },
    ],
    approve: true,
  },
  {
    slug: 'demo-banana-orasi',
    name: 'Banana sa orasima (DEMO)',
    mealCategory: 'SNACK',
    description: 'Banana sa orasima i cimetom. Sadrži orašaste plodove.',
    servings: 4,
    yieldFactor: '1.0000',
    prepMinutes: 5,
    storage: 'Čuvati na 0–4 °C.',
    lines: [
      { sku: 'DEMO-BANANA', qty: '480', unit: 'G' },
      { sku: 'DEMO-WALNUTS', qty: '80', unit: 'G' },
      { sku: 'DEMO-CINNAMON', qty: '2', unit: 'G' },
    ],
    steps: [{ text: 'Bananu iseći, posuti orasima i cimetom.', minutes: 5 }],
    portions: [
      {
        tier: 'STANDARD',
        multiplier: '1.0000',
        weight: '140',
        packaging: [
          { code: 'DEMO-BOX-750', qty: '1' },
          { code: 'DEMO-LID', qty: '1' },
        ],
      },
    ],
    approve: true,
  },
  {
    slug: 'demo-curetina-nacrt',
    name: 'Ćuretina sa spanaćem (DEMO nacrt)',
    mealCategory: 'DINNER',
    description: 'Nacrt: ćureći file još nema cenu dobavljača, pa trošak nije potpun.',
    servings: 4,
    yieldFactor: '0.9000',
    prepMinutes: 30,
    storage: 'Čuvati na 0–4 °C.',
    lines: [
      { sku: 'DEMO-TURKEY', qty: '640', unit: 'G' },
      { sku: 'DEMO-SPINACH', qty: '200', unit: 'G' },
      { sku: 'DEMO-OLIVE-OIL', qty: '30', unit: 'ML' },
      { sku: 'DEMO-SALT', qty: '5', unit: 'G' },
    ],
    steps: [
      {
        text: 'Ćuretinu ispeći, spanać kratko proprži na ulju.',
        minutes: 20,
        qc: 'Temperatura u jezgru ≥ 75 °C.',
      },
    ],
    portions: [
      {
        tier: 'STANDARD',
        multiplier: '1.0000',
        weight: '300',
        packaging: [
          { code: 'DEMO-BOX-750', qty: '1' },
          { code: 'DEMO-LID', qty: '1' },
        ],
      },
    ],
    approve: false,
  },
];

const kj = (kcal: number) => Math.round(kcal * 4.184).toString();

export const seedCatalog = async (prisma: PrismaClient) => {
  const supplierIds = {} as Record<TSupplierKey, string>;
  for (const [key, s] of Object.entries(SUPPLIERS) as [
    TSupplierKey,
    (typeof SUPPLIERS)[TSupplierKey],
  ][]) {
    const existing = await prisma.supplier.findFirst({ where: { name: s.name } });
    supplierIds[key] = (
      existing ??
      (await prisma.supplier.create({
        data: {
          name: s.name,
          leadTimeDays: s.leadTimeDays,
          notes: 'DEMO dobavljač — izmišljeni podaci.',
        },
      }))
    ).id;
  }

  const allergens = new Map((await prisma.allergen.findMany()).map((a) => [a.code, a.id]));
  const categoryIds = new Map<string, string>();
  for (const [code, name] of Object.entries(CATEGORY_NAMES)) {
    const row = await prisma.ingredientCategory.upsert({
      where: { name },
      create: { name },
      update: {},
    });
    categoryIds.set(code, row.id);
  }
  const ingredientIds = new Map<string, string>();
  for (const item of INGREDIENTS) {
    const existing = await prisma.ingredient.findUnique({ where: { sku: item.sku } });
    if (existing) {
      ingredientIds.set(item.sku, existing.id);
      continue;
    }
    const created = await prisma.ingredient.create({
      data: {
        sku: item.sku,
        name: item.name,
        categoryId: categoryIds.get(item.category)!,
        canonicalUnit: item.canonicalUnit,
        densityGPerMl: item.density ?? null,
        pieceWeightG: item.pieceWeight ?? null,
        defaultEdibleYield: item.yield ?? '1',
        description: 'DEMO namirnica.',
        aliases: item.aliases ? { create: item.aliases.map((alias) => ({ alias })) } : undefined,
        allergens: item.allergens
          ? {
              create: item.allergens.map((a) => ({
                allergenId: allergens.get(a.code)!,
                relation: a.relation,
                evidence: a.evidence,
                verifiedAt: PRICE_FROM,
              })),
            }
          : undefined,
        nutrition: item.nutrition
          ? {
              create: {
                version: 1,
                basis: item.nutrition.basis,
                source: NUTRITION_SOURCE,
                isEstimate: true,
                values: {
                  create: [
                    { nutrientCode: 'ENERGY_KJ', amount: kj(item.nutrition.kcal) },
                    { nutrientCode: 'ENERGY_KCAL', amount: item.nutrition.kcal.toString() },
                    { nutrientCode: 'FAT', amount: item.nutrition.fat.toString() },
                    { nutrientCode: 'SATURATED_FAT', amount: item.nutrition.sat.toString() },
                    { nutrientCode: 'CARBOHYDRATE', amount: item.nutrition.carbs.toString() },
                    { nutrientCode: 'SUGARS', amount: item.nutrition.sugars.toString() },
                    { nutrientCode: 'FIBER', amount: item.nutrition.fiber.toString() },
                    { nutrientCode: 'PROTEIN', amount: item.nutrition.protein.toString() },
                    { nutrientCode: 'SALT', amount: item.nutrition.salt.toString() },
                  ],
                },
              },
            }
          : undefined,
      },
    });
    ingredientIds.set(item.sku, created.id);
    for (const offer of item.offers) {
      await prisma.supplierIngredient.create({
        data: {
          supplierId: supplierIds[offer.supplier],
          ingredientId: created.id,
          packQuantity: offer.pack,
          packUnit: offer.unit,
          isPreferred: offer.preferred ?? false,
          prices: {
            create: {
              amount: offer.price,
              vatRatePercent: '10.00',
              validFrom: PRICE_FROM,
              sourceDocument: 'DEMO cenovnik',
            },
          },
        },
      });
    }
  }

  const packagingIds = new Map<string, string>();
  for (const p of PACKAGING) {
    const existing = await prisma.packagingSku.findUnique({ where: { code: p.code } });
    const sku =
      existing ??
      (await prisma.packagingSku.create({
        data: {
          code: p.code,
          name: p.name,
          material: p.material,
          foodContactApproved: true,
          prices: {
            create: {
              unitAmount: p.price,
              vatRatePercent: '20.00',
              validFrom: PRICE_FROM,
              supplierId: supplierIds.pack,
              sourceDocument: 'DEMO cenovnik',
            },
          },
        },
      }));
    packagingIds.set(p.code, sku.id);
  }
  // Demo ingredients: their allergen lists above are declared on purpose (including "none"),
  // so they count as reviewed; each gets a picture and an onboarding tile (ADR 023).
  for (const [index, item] of INGREDIENTS.entries()) {
    await prisma.ingredient.updateMany({
      where: { sku: item.sku, allergensReviewedAt: null },
      data: { allergensReviewedAt: PRICE_FROM },
    });
    const picture = SEED_PICTURES[item.sku];
    if (picture) {
      await prisma.ingredient.updateMany({
        where: { sku: item.sku, illustration: null, svgMarkup: null },
        data: { illustration: picture, showInOnboarding: true, onboardingSortOrder: index * 10 },
      });
    }
  }

  for (const [slug, illustration] of Object.entries(RECIPE_PICTURES)) {
    await prisma.recipe.updateMany({
      where: { slug, illustration: null, svgMarkup: null },
      data: { illustration },
    });
  }
  const approvedBySlug = new Map<string, string>();
  for (const r of RECIPES) {
    const existing = await prisma.recipe.findUnique({
      where: { slug: r.slug },
      include: { versions: { where: { status: 'APPROVED' } } },
    });
    if (existing) {
      if (existing.versions[0]) approvedBySlug.set(r.slug, existing.versions[0].id);
      continue;
    }
    const recipe = await prisma.recipe.create({
      data: {
        slug: r.slug,
        name: r.name,
        description: r.description,
        mealCategory: r.mealCategory,
        illustration: RECIPE_PICTURES[r.slug] ?? null,
        versions: {
          create: {
            version: 1,
            plannedServingCount: r.servings,
            yieldFactor: r.yieldFactor,
            prepMinutes: r.prepMinutes,
            storageInstructions: r.storage,
            reheatingInstructions: r.reheating ?? null,
            lines: {
              create: r.lines.map((l, index) => ({
                sortOrder: index,
                ingredientId: l.sku ? ingredientIds.get(l.sku)! : null,
                subRecipeVersionId: l.sub ? approvedBySlug.get(l.sub)! : null,
                quantity: l.qty,
                unit: l.unit,
                edibleYield: l.yield ?? null,
                stage: l.stage ?? null,
                isOptional: l.optional ?? false,
              })),
            },
            steps: {
              create: r.steps.map((s, index) => ({
                sequence: index + 1,
                instruction: s.text,
                durationMinutes: s.minutes ?? null,
                temperatureC: s.temp ?? null,
                qualityCheck: s.qc ?? null,
              })),
            },
          },
        },
      },
      include: { versions: true },
    });
    const version = recipe.versions[0]!;
    for (const p of r.portions) {
      await prisma.recipePortion.create({
        data: {
          recipeVersionId: version.id,
          tier: p.tier,
          multiplier: p.multiplier,
          finishedWeightGrams: p.weight,
          packaging: {
            create: p.packaging.map((k) => ({
              packagingSkuId: packagingIds.get(k.code)!,
              quantity: k.qty,
            })),
          },
        },
      });
    }
    if (!r.approve) continue;
    await prisma.recipeVersion.update({
      where: { id: version.id },
      data: { status: 'IN_REVIEW', submittedAt: new Date() },
    });
    const asOf = new Date();
    const analysis = await analyzeRecipeVersion(prisma, version.id, asOf);
    const checks = {
      allergensReviewed: true,
      nutritionReviewed: true,
      packagingReviewed: true,
      foodSafetyReviewed: true,
    };
    const problems = approvalProblems('IN_REVIEW', r.lines.length, analysis, checks);
    if (problems.length)
      throw new Error(`Demo recipe ${r.slug} cannot be approved: ${problems.join(', ')}`);
    await prisma.$transaction((tx) =>
      approveVersion(tx, {
        versionId: version.id,
        actorId: null,
        note: 'DEMO odobrenje (seed)',
        asOf,
      }),
    );
    approvedBySlug.set(r.slug, version.id);
  }
};
