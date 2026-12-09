// Development only: gives a driver real routes for today so the driver screens can be tried.
// It runs the same steps the kitchen and dispatcher would, through the running API (so every
// rule, audit entry and safety gate applies):
//   production plan for the dispatch date → batches produced, checked, approved and packed →
//   every label scanned at packing → shipments → routes planned for the driver (ADR 027).
// Before shipments are planned, addresses of automated-test accounts (…@e2e.fitpack.test and
// household members without e-mail) are spread over demo streets of the DEMO zone, so the map
// shows separate stops. Real accounts are never changed.
//
//   pnpm --filter @fitpack/api demo:driver-routes [YYYY-MM-DD] [driver e-mail]
//
// Defaults: today, vozac@fitpack.test. The API must be running (pnpm dev). Refuses production.
import { PrismaPg } from '@prisma/adapter-pg';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { addDays, localDateOf } from '../src/common/time/local-date.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { pgPoolConfig } from '../src/database/pg-pool-config.js';

if (process.env.NODE_ENV === 'production') {
  console.error('demo-driver-routes is a development tool and never runs in production.');
  process.exit(1);
}
const rootEnv = resolve(import.meta.dirname, '../../../.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const API = (process.env.DEMO_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const ORIGIN = process.env.ADMIN_ORIGIN ?? 'http://localhost:3002';
const PASSWORD = process.env.SEED_DEV_PASSWORD ?? 'FitPack-dev-2026!';
const date = process.argv[2] ?? localDateOf(new Date());
const driverEmail = process.argv[3] ?? 'vozac@fitpack.test';
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error('Date must be YYYY-MM-DD.');
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg(pgPoolConfig(process.env.DATABASE_URL!, process.env.DATABASE_CA_CERT)),
});

/** Demo street points around the centre of Kragujevac (approximate, inside the DEMO zone). */
const DEMO_STREETS: readonly [string, string, number, number][] = [
  ['Karađorđeva', '15', 44.0155, 20.915],
  ['Kneza Miloša', '40', 44.0105, 20.9175],
  ['Lepenički bulevar', '8', 44.009, 20.9065],
  ['Svetozara Markovića', '22', 44.017, 20.9095],
  ['Dr Zorana Đinđića', '5', 44.016, 20.9205],
  ['Kralja Aleksandra I Karađorđevića', '60', 44.0185, 20.902],
  ['Branka Radičevića', '11', 44.008, 20.913],
  ['Vojvode Putnika', '3', 44.02, 20.913],
  ['Save Kovačevića', '18', 44.014, 20.9235],
  ['Daničićeva', '9', 44.0115, 20.904],
  ['Jovana Cvijića', '14', 44.0215, 20.918],
  ['Nikole Pašića', '21', 44.006, 20.917],
  ['Miloja Pavlovića', '7', 44.023, 20.906],
  ['Ljubomira Nenadovića', '4', 44.004, 20.9095],
  ['Vuka Karadžića', '33', 44.0245, 20.9135],
  ['Bulevar kraljice Marije', '12', 44.0075, 20.9225],
  ['Dositejeva', '19', 44.0195, 20.925],
  ['Kosovska', '6', 44.0035, 20.9025],
  ['Ive Andrića', '27', 44.026, 20.92],
  ['Slobode', '2', 44.0125, 20.928],
];

/** Minimal cookie session for the admin client (cookies + allowlisted Origin, ADR 003). */
const session = () => {
  const jar = new Map<string, string>();
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-fp-client': 'admin',
        origin: ORIGIN,
        cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const i = pair!.indexOf('=');
      jar.set(pair!.slice(0, i), pair!.slice(i + 1));
    }
    const text = await res.text();
    const json = text ? JSON.parse(text) : null;
    if (!res.ok) {
      const detail = json?.message ?? text;
      const fields = json?.errors ? ` ${JSON.stringify(json.errors)}` : '';
      throw new Error(`${method} ${path} → ${res.status}: ${detail}${fields}`);
    }
    return json;
  };
  return {
    get: (p: string) => call('GET', p),
    post: (p: string, b: unknown = {}) => call('POST', p, b),
    login: (email: string) => call('POST', '/v1/auth/login', { email, password: PASSWORD }),
  };
};

const step = (text: string) => process.stdout.write(`• ${text}\n`);

const main = async () => {
  const kitchen = await prisma.kitchen.findFirstOrThrow({ where: { name: 'DEMO kuhinja' } });
  const driver = await prisma.user.findUnique({
    where: { email: driverEmail },
    include: { driverProfile: true },
  });
  if (!driver?.driverProfile?.isActive || driver.driverProfile.cityId !== kitchen.cityId) {
    throw new Error(`${driverEmail} is not an active driver of the DEMO kitchen's city.`);
  }
  const zone = await prisma.deliveryZone.findFirst({
    where: { isActive: true, serviceArea: { cityId: kitchen.cityId } },
    orderBy: { priority: 'asc' },
  });
  const admin = session();
  await admin.login('admin@fitpack.test');
  const k = kitchen.id;

  // 1. Kitchen: plan, stock for shortages, produce, check, approve, pack, verify.
  const existing = await prisma.productionPlan.findFirst({
    where: { kitchenId: k, productionDate: new Date(`${date}T00:00:00Z`) },
  });
  if (existing) {
    step(`Production plan for ${date} already exists — continuing with packing and dispatch.`);
  } else {
    const preview = await admin.get(`/v1/admin/kitchens/${k}/production/preview?date=${date}`);
    if (!preview.canLock) {
      throw new Error(
        `Production for ${date} cannot be locked: ${
          preview.dayCount === 0 ? 'no locked meal days' : (preview.issues as string[]).join(' ')
        }`,
      );
    }
    for (const n of preview.needs as {
      shortage: string;
      ingredientId: string | null;
      packagingSkuId: string | null;
      canonicalUnit: string;
    }[]) {
      if (Number(n.shortage) <= 0) continue;
      await admin.post(`/v1/admin/kitchens/${k}/stock-lots`, {
        ...(n.ingredientId
          ? { ingredientId: n.ingredientId }
          : { packagingSkuId: n.packagingSkuId }),
        quantity: String(Math.ceil(Number(n.shortage)) + 1),
        unit: n.canonicalUnit,
        totalNetCost: '100.00',
        lotCode: `DEMO-${randomUUID().slice(0, 8)}`,
        expiryDate: addDays(date, 4),
        reason: 'Demo: prijem za probnu rutu vozača',
      });
    }
    await admin.post('/v1/admin/production-plans', { kitchenId: k, date });
    step(`Production plan for ${date} created.`);
  }
  const plan = await prisma.productionPlan.findFirstOrThrow({
    where: { kitchenId: k, productionDate: new Date(`${date}T00:00:00Z`) },
    include: { batches: true },
  });
  for (const b of plan.batches) {
    if (b.status === 'PLANNED') await admin.post(`/v1/admin/production-batches/${b.id}/start`);
    let current = await prisma.productionBatch.findUniqueOrThrow({ where: { id: b.id } });
    if (current.status === 'IN_PROGRESS') {
      const done = await admin.post(`/v1/admin/production-batches/${b.id}/complete`, {
        producedPortions: b.plannedPortions,
        wastedPortions: 0,
      });
      for (const checkName of done.requiredChecks as string[]) {
        await admin.post(`/v1/admin/production-batches/${b.id}/checks`, {
          checkName,
          result: 'PASS',
        });
      }
    }
    current = await prisma.productionBatch.findUniqueOrThrow({ where: { id: b.id } });
    if (current.status === 'QC_PENDING') {
      await admin.post(`/v1/admin/production-batches/${b.id}/approve`);
    }
    current = await prisma.productionBatch.findUniqueOrThrow({ where: { id: b.id } });
    if (current.status === 'APPROVED_FOR_PACKING')
      await admin.post(`/v1/admin/production-batches/${b.id}/pack`);
  }
  step(`${plan.batches.length} batch(es) produced, checked, approved and packed.`);
  const manifests = (await admin.get(`/v1/admin/kitchens/${k}/manifests?date=${date}`)) as {
    id: string;
    units: { code: string; status: string }[];
  }[];
  let scanned = 0;
  for (const m of manifests) {
    for (const u of m.units) {
      if (u.status !== 'PACKED') continue;
      await admin.post(`/v1/admin/manifests/${m.id}/scan`, { code: u.code });
      scanned += 1;
    }
  }
  step(`${scanned} label(s) verified at packing.`);

  // 2. Spread automated-test accounts over demo streets (only those accounts, only lat/lng/street).
  const subs = await prisma.subscription.findMany({
    where: {
      kitchenId: k,
      status: 'ACTIVE',
      OR: [
        { user: { email: { endsWith: '@e2e.fitpack.test' } } },
        { user: { email: { endsWith: '.invalid' } } },
      ],
    },
    select: { addressId: true },
  });
  const addressIds = [...new Set(subs.map((s) => s.addressId))];
  const inZone = DEMO_STREETS.filter(
    ([, , lat, lng]) =>
      !zone ||
      (lat >= Number(zone.minLat) &&
        lat <= Number(zone.maxLat) &&
        lng >= Number(zone.minLng) &&
        lng <= Number(zone.maxLng)),
  );
  for (const [i, id] of addressIds.entries()) {
    const [street, houseNumber, lat, lng] = inZone[i % inZone.length]!;
    await prisma.customerAddress.update({
      where: { id },
      data: { street, houseNumber, lat, lng },
    });
  }
  step(`${addressIds.length} test-account address(es) spread over demo streets.`);

  // 3. Dispatch: shipments, then routes split for the driver (ADR 027). A rerun replaces this
  // driver's planned routes of the day that have nothing loaded yet. Only boxes verified at
  // packing go on routes: a box with no packed meal could never be loaded.
  await admin.post('/v1/admin/shipments/plan', { kitchenId: k, date });
  const previous = await prisma.deliveryRoute.findMany({
    where: {
      kitchenId: k,
      dispatchDate: new Date(`${date}T00:00:00Z`),
      status: 'PLANNED',
      driverUserId: driver.id,
      stops: { none: { shipments: { some: { status: 'LOADED' } } } },
    },
  });
  for (const r of previous) {
    await admin.post(`/v1/admin/routes/${r.id}/cancel`, {
      reason: 'Demo: ponovno planiranje rute vozača',
    });
  }
  if (previous.length) step(`${previous.length} earlier planned route(s) replaced.`);
  const routes = (await admin.post('/v1/admin/routes/plan', {
    kitchenId: k,
    date,
    maxStops: 20,
    driverUserIds: [driver.id],
    readyOnly: true,
  })) as { id: string }[];
  const waiting = await prisma.deliveryBatch.count({
    where: { kitchenId: k, dispatchDate: new Date(`${date}T00:00:00Z`), status: 'PLANNED' },
  });
  if (waiting) step(`${waiting} box(es) still wait for packing and are not on a route.`);
  const van = await prisma.vehicle.findFirst({
    where: { cityId: kitchen.cityId, isActive: true, refrigerated: true },
    orderBy: { capacityParcels: 'desc' },
  });
  const all = await prisma.deliveryRoute.findMany({
    where: {
      kitchenId: k,
      dispatchDate: new Date(`${date}T00:00:00Z`),
      status: 'PLANNED',
    },
    include: { stops: true },
  });
  for (const r of all) {
    if (r.driverUserId && r.vehicleId) continue;
    await admin.post(`/v1/admin/routes/${r.id}/assign`, {
      driverUserId: r.driverUserId ?? driver.id,
      vehicleId: r.vehicleId ?? van!.id,
    });
  }
  step(
    `${all.length} route(s) for ${driverEmail} on ${date}: ${all
      .map((r) => `${r.code} (${r.stops.length} stajališta)`)
      .join(', ')}.`,
  );
  if (routes.length === 0 && all.length === 0) step('No boxes to deliver on that date.');
  process.stdout.write(`Sign in as ${driverEmail} at ${ORIGIN}/driver/today (date ${date}).\n`);
};

main()
  .catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
