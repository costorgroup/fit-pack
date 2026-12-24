/* eslint-disable no-console -- a command-line script reports to the terminal */
// Fills in the English texts of the website (ADR 044): `pnpm db:english`. Safe to run again.
import { fillEnglish } from './fill.js';
import { scriptClient } from '../script-client.js';

const prisma = scriptClient();

fillEnglish(prisma)
  .then((count) => console.log(`${count} English texts filled in`))
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
