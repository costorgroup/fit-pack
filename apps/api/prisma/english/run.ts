/* eslint-disable no-console -- a command-line script reports to the terminal */
// Fills in the English texts of the website (ADR 044): `pnpm db:english`. Safe to run again.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { fillEnglish } from './fill.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

fillEnglish(prisma)
  .then((count) => console.log(`${count} English texts filled in`))
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
