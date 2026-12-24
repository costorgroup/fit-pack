// Development/staging seed. Idempotent: safe to run repeatedly. Refuses to run in production.
// All demo data is fictional: the delivery zone and kitchen are NOT operational approvals.
import { hash } from '@node-rs/argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '../src/generated/prisma/client.js';
import { pgPoolConfig } from '../src/database/pg-pool-config.js';
import { boundingBox, parseZoneGeometry } from '../src/modules/geography/geo.js';
import { PERMISSIONS, ROLES } from '../src/modules/rbac/catalog.js';
import { seedCatalog } from './seed-catalog.js';
import { seedCheckout } from './seed-checkout.js';
import { seedContent } from './seed-content.js';
import { seedDelivery } from './seed-delivery.js';
import { seedKitchen } from './seed-kitchen.js';
import { seedLegal } from './seed-legal.js';
import { seedPricing } from './seed-pricing.js';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Refusing to seed a production database.');
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required to seed.');
const devPassword = process.env.SEED_DEV_PASSWORD ?? 'FitPack-dev-2026!';

const prisma = new PrismaClient({
  adapter: new PrismaPg(pgPoolConfig(connectionString, process.env.DATABASE_CA_CERT)),
});
const d = (n: number) => new Prisma.Decimal(n.toFixed(6));

/** Fictional demo zone roughly around central Kragujevac (for development only). */
const DEMO_ZONE = parseZoneGeometry({
  type: 'Polygon',
  coordinates: [
    [
      [20.885, 43.995],
      [20.945, 43.995],
      [20.945, 44.035],
      [20.885, 44.035],
      [20.885, 43.995],
    ],
  ],
});

const seedRbac = async () => {
  for (const [code, description] of Object.entries(PERMISSIONS)) {
    await prisma.permission.upsert({
      where: { code },
      update: { description },
      create: { code, description },
    });
  }
  const permissions = await prisma.permission.findMany();
  const byCode = new Map(permissions.map((p) => [p.code, p.id]));
  for (const [code, role] of Object.entries(ROLES)) {
    const saved = await prisma.role.upsert({
      where: { code },
      update: { name: role.name, description: role.description, isStaff: role.isStaff },
      create: { code, name: role.name, description: role.description, isStaff: role.isStaff },
    });
    // Development seed keeps the default mapping exact.
    await prisma.rolePermission.deleteMany({ where: { roleId: saved.id } });
    await prisma.rolePermission.createMany({
      data: role.permissions.map((p) => ({ roleId: saved.id, permissionId: byCode.get(p)! })),
    });
  }
};

const seedGeography = async () => {
  const city = await prisma.city.upsert({
    where: { slug: 'kragujevac' },
    update: {},
    create: {
      name: 'Kragujevac',
      slug: 'kragujevac',
      code: 'KG',
      isActive: true,
      centerLat: d(44.0128),
      centerLng: d(20.9114),
    },
  });
  let area = await prisma.serviceArea.findFirst({
    where: { cityId: city.id, name: 'Kragujevac — centar (DEMO)' },
  });
  area ??= await prisma.serviceArea.create({
    data: { cityId: city.id, name: 'Kragujevac — centar (DEMO)', status: 'ACTIVE' },
  });
  const existingZone = await prisma.deliveryZone.findFirst({ where: { serviceAreaId: area.id } });
  if (!existingZone) {
    const box = boundingBox(DEMO_ZONE);
    await prisma.deliveryZone.create({
      data: {
        serviceAreaId: area.id,
        name: 'DEMO zona — centar',
        geometry: DEMO_ZONE as unknown as Prisma.InputJsonValue,
        minLat: d(box.minLat),
        maxLat: d(box.maxLat),
        minLng: d(box.minLng),
        maxLng: d(box.maxLng),
      },
    });
  }
  let kitchen = await prisma.kitchen.findFirst({
    where: { cityId: city.id, name: 'DEMO kuhinja' },
  });
  kitchen ??= await prisma.kitchen.create({
    data: {
      cityId: city.id,
      name: 'DEMO kuhinja',
      addressLine: 'Fiktivna adresa za razvoj',
      lat: d(44.0128),
      lng: d(20.9114),
      isActive: false,
      safetyStatus: 'NOT_APPROVED',
    },
  });
  await prisma.kitchenServiceArea.upsert({
    where: { kitchenId_serviceAreaId: { kitchenId: kitchen.id, serviceAreaId: area.id } },
    update: {},
    create: { kitchenId: kitchen.id, serviceAreaId: area.id },
  });
};

const DEMO_USERS: Array<{ email: string; name: string; roles: string[] }> = [
  { email: 'admin@fitpack.test', name: 'Demo administrator', roles: ['SUPER_ADMIN'] },
  { email: 'operacije@fitpack.test', name: 'Demo operacije', roles: ['OPERATIONS_MANAGER'] },
  { email: 'kuhinja@fitpack.test', name: 'Demo kuhinja', roles: ['KITCHEN_MANAGER'] },
  { email: 'podrska@fitpack.test', name: 'Demo podrška', roles: ['SUPPORT'] },
  { email: 'vozac@fitpack.test', name: 'Demo vozač', roles: ['DRIVER'] },
  { email: 'dispecer@fitpack.test', name: 'Demo dispečer', roles: ['DISPATCHER'] },
  { email: 'kupac@fitpack.test', name: 'Demo kupac', roles: ['CUSTOMER'] },
];

const seedUsers = async () => {
  const passwordHash = await hash(devPassword, {
    algorithm: 2,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });
  for (const demo of DEMO_USERS) {
    const exists = await prisma.user.findUnique({ where: { email: demo.email } });
    if (exists) continue; // never overwrite a password someone changed
    const roles = await prisma.role.findMany({ where: { code: { in: demo.roles } } });
    await prisma.user.create({
      data: {
        email: demo.email,
        passwordHash,
        emailVerifiedAt: new Date(),
        customerProfile: { create: { displayName: demo.name } },
        roles: { create: roles.map((r) => ({ roleId: r.id })) },
      },
    });
  }
};

const main = async () => {
  await prisma.publicBrandSetting.upsert({
    where: { key: 'default' },
    update: {},
    create: { key: 'default', companyName: 'FitPack', accentHex: '#01A07E' },
  });
  await seedRbac();
  await seedGeography();
  await seedUsers();
  // `pnpm db:menu` replaces the demo recipes, menu and prices (ADR 039); do not bring them back.
  const realMenu = await prisma.recipe.findUnique({ where: { slug: 'tofu-saksuka' } });
  if (!realMenu) {
    await seedCatalog(prisma);
    await seedPricing(prisma);
  }
  await seedCheckout(prisma);
  await seedKitchen(prisma);
  await seedDelivery(prisma);
  await seedContent(prisma);
  // Legal drafts stay unpublished; tests publish their own cookie revisions.
  await seedLegal(prisma, { publishConsent: process.env.NODE_ENV !== 'test' });
  console.log(
    'Seed complete: brand, roles/permissions, Kragujevac demo geography, demo users, demo catalog, demo menus/packages/prices, payment methods (development adapter), cutoff rules, storage locations, opening stock, delivery vans, the demo driver, website content drafts, unpublished legal drafts and the cookie registry.',
  );
  console.log(`Demo accounts (*@fitpack.test) use the password from SEED_DEV_PASSWORD.`);
};

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
