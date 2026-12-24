/* eslint-disable no-console -- a command-line script reports to the terminal */
// Fills in the English texts of the website (ADR 044): `pnpm db:english`. Safe to run again.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { pgPoolConfig } from '../../src/database/pg-pool-config.js';
import { fillEnglish } from './fill.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg(pgPoolConfig(process.env.DATABASE_URL!, process.env.DATABASE_CA_CERT)),
});

fillEnglish(prisma)
  .then((count) => console.log(`${count} English texts filled in`))
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
