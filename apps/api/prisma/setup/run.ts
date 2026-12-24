/* eslint-disable no-console -- a command-line script reports to the terminal */
// A new database without demo data (ADR 048): `pnpm db:setup`. Applies the migrations, adds what
// FitPack needs to run, then the real menu, prices, delivery, English texts and addresses, and one
// administrator. Refuses a database that already has accounts or a kitchen it did not make.
//
// SETUP_ADMIN_EMAIL and SETUP_ADMIN_PASSWORD are asked for when they are not set.
// Optional: SETUP_KITCHEN_NAME, SETUP_KITCHEN_ADDRESS.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { isEmail } from 'class-validator';
import { PasswordService } from '../../src/modules/auth/password.service.js';
import { seedCheckout } from '../seed-checkout.js';
import { seedContent } from '../seed-content.js';
import { seedStorage } from '../seed-kitchen.js';
import { seedLegal } from '../seed-legal.js';
import { seedDeliveryModes } from '../seed-pricing.js';
import { scriptClient } from '../script-client.js';
import { seedBrand, seedRbac } from './base.js';

const PASSWORD_MIN = 12;
const CITY = {
  name: 'Kragujevac',
  slug: 'kragujevac',
  code: 'KG',
  isActive: true,
  centerLat: '44.012800',
  centerLng: '20.911400',
};
const KITCHEN = process.env.SETUP_KITCHEN_NAME?.trim() || 'Kuhinja Kragujevac';
const KITCHEN_ADDRESS = process.env.SETUP_KITCHEN_ADDRESS?.trim() || 'Uneti adresu kuhinje';

const prisma = scriptClient();

const API_DIR = resolve(import.meta.dirname, '../..');

/** Runs a tool of this package; its output goes straight to the terminal. */
const run = (tool: 'prisma' | 'tsx', ...args: string[]) => {
  const { status, error } = spawnSync(resolve(API_DIR, 'node_modules/.bin', tool), args, {
    cwd: API_DIR,
    stdio: 'inherit',
  });
  if (error) console.error(error.message);
  return status === 0;
};

const requireRun = (...command: Parameters<typeof run>) => {
  if (!run(...command)) throw new Error(`"${command.join(' ')}" failed.`);
};

const assertEmpty = async () => {
  const [tables] = await prisma.$queryRaw<{ ready: boolean }[]>`
    SELECT to_regclass('public."user"') IS NOT NULL AND to_regclass('public.kitchen') IS NOT NULL AS ready`;
  if (!tables?.ready) return;
  const [found] = await prisma.$queryRaw<{ users: number; kitchens: number }[]>`
    SELECT (SELECT count(*)::int FROM "user") AS users,
           (SELECT count(*)::int FROM kitchen WHERE name <> ${KITCHEN}) AS kitchens`;
  if (found!.users > 0 || found!.kitchens > 0)
    throw new Error(
      `This database is not empty (accounts: ${found!.users}, other kitchens: ${found!.kitchens}). ` +
        'Nothing was changed. Use a new, empty database.',
    );
};

const ask = async (question: string, hidden = false) => {
  if (!process.stdin.isTTY)
    throw new Error('Set SETUP_ADMIN_EMAIL and SETUP_ADMIN_PASSWORD, or run it in a terminal.');
  process.stdout.write(question);
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
  const reader = createInterface({
    input: process.stdin,
    output: hidden ? silent : process.stdout,
    terminal: true,
  });
  // Ctrl+C stops the setup instead of leaving the question open.
  reader.on('SIGINT', () => process.exit(130));
  const answer = await reader.question('');
  reader.close();
  if (hidden) process.stdout.write('\n');
  return answer;
};

const readAdmin = async () => {
  const email = (process.env.SETUP_ADMIN_EMAIL ?? (await ask('Administrator e-mail: ')))
    .trim()
    .toLowerCase();
  if (!isEmail(email)) throw new Error('The administrator e-mail is not valid.');
  const given = process.env.SETUP_ADMIN_PASSWORD;
  const password = given ?? (await ask(`Password (at least ${PASSWORD_MIN} characters): `, true));
  if (password.length < PASSWORD_MIN)
    throw new Error(`The password needs at least ${PASSWORD_MIN} characters.`);
  if (given === undefined && password !== (await ask('Password again: ', true)))
    throw new Error('The passwords do not match.');
  return { email, password };
};

/** Everything here can run again, so a setup that stopped half-way can be repeated. */
const seedBase = async () => {
  await seedBrand(prisma);
  await seedRbac(prisma);
  const city = await prisma.city.upsert({
    where: { slug: CITY.slug },
    update: {},
    create: CITY,
  });
  const area =
    (await prisma.serviceArea.findFirst({ where: { cityId: city.id } })) ??
    (await prisma.serviceArea.create({
      data: { cityId: city.id, name: city.name, status: 'ACTIVE' },
    }));
  // Not approved on purpose: only the food-safety review may approve a kitchen, in admin.
  const kitchen =
    (await prisma.kitchen.findFirst({ where: { cityId: city.id, name: KITCHEN } })) ??
    (await prisma.kitchen.create({
      data: {
        cityId: city.id,
        name: KITCHEN,
        addressLine: KITCHEN_ADDRESS,
        lat: city.centerLat,
        lng: city.centerLng,
        isActive: true,
        safetyStatus: 'NOT_APPROVED',
        serviceAreas: { create: { serviceAreaId: area.id } },
      },
    }));
  await seedDeliveryModes(prisma, area.id);
  await seedCheckout(prisma, kitchen.id);
  await seedStorage(prisma, kitchen.id);
  await seedContent(prisma, { samples: false });
};

const createAdmin = async ({ email, password }: { email: string; password: string }) => {
  const role = await prisma.role.findUniqueOrThrow({ where: { code: 'SUPER_ADMIN' } });
  await prisma.user.create({
    data: {
      email,
      passwordHash: await new PasswordService().hash(password),
      emailVerifiedAt: new Date(),
      customerProfile: { create: { displayName: 'Administrator' } },
      roles: { create: { roleId: role.id } },
    },
  });
};

const main = async () => {
  await assertEmpty();
  const admin = await readAdmin();
  requireRun('prisma', 'migrate', 'deploy');
  await seedBase();
  requireRun('tsx', 'prisma/menu/install.ts');
  requireRun('tsx', 'prisma/menu/set-prices.ts');
  requireRun('tsx', 'prisma/delivery/set-delivery.ts');
  requireRun('tsx', 'prisma/english/run.ts');
  // Comes from an outside server; the rest works without it and it can be repeated on its own.
  const hasAddresses = run('tsx', 'prisma/addresses/import.ts');
  // Last: from here on the database counts as in use and a repeated setup is refused.
  await createAdmin(admin);
  await seedLegal(prisma, { publishConsent: true });
  console.log(`\nReady. Sign in to the admin as ${admin.email}.`);
  if (!hasAddresses) console.log('Addresses are missing: run "pnpm db:addresses" later.');
  console.log(
    `Before the first order: enter the address of "${KITCHEN}" and approve it, add vans and drivers.`,
  );
};

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
