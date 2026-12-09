import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

/**
 * Integration tests use a dedicated database so they never touch development data.
 * TEST_DATABASE_URL wins; otherwise DATABASE_URL with the database name `<name>_test`.
 */
export default async function setup(): Promise<void> {
  const envFile = resolve(import.meta.dirname, '../../../.env');
  if (!process.env.DATABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);
  const base = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!base)
    throw new Error('Integration tests need DATABASE_URL (pnpm db:up or pnpm db:up:native).');

  const url = new URL(base);
  if (!process.env.TEST_DATABASE_URL) url.pathname = `${url.pathname.replace(/^\//, '')}_test`;
  const dbName = url.pathname.replace(/^\//, '');
  if (!/^[a-z0-9_]+$/.test(dbName)) throw new Error(`Unsafe test database name: ${dbName}`);

  const admin = new URL(url);
  admin.pathname = '/postgres';
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (exists.rowCount === 0) await client.query(`CREATE DATABASE "${dbName}"`);
  await client.end();

  const env = { ...process.env, DATABASE_URL: url.toString(), NODE_ENV: 'test' };
  const cwd = resolve(import.meta.dirname, '..');
  const run = (command: string) =>
    execSync(command, { cwd, env, stdio: ['ignore', 'ignore', 'inherit'] });
  run('pnpm exec prisma migrate deploy');
  run('pnpm exec tsx prisma/seed.ts');
  process.env.DATABASE_URL = url.toString();
}
