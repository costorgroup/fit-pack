import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { pgPoolConfig } from '../src/database/pg-pool-config.js';
import { PrismaClient } from '../src/generated/prisma/client.js';

/**
 * The database connection of the command-line scripts. Reads the monorepo's .env (variables that
 * are already set win) and verifies a managed database against its own CA, like the API.
 */
export const scriptClient = () => {
  const rootEnv = resolve(import.meta.dirname, '../../../.env');
  if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required.');
  return new PrismaClient({
    adapter: new PrismaPg(pgPoolConfig(url, process.env.DATABASE_CA_CERT)),
  });
};
