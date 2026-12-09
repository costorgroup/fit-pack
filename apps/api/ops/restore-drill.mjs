// Restore drill: restores a backup into a fresh scratch database and runs the integrity check.
//   pnpm --filter @fitpack/api ops:restore-drill <file.dump>
// Never targets the live database: the scratch database name is derived and dropped afterwards.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

const envFile = resolve(import.meta.dirname, '../../../.env');
if (!process.env.DATABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);
const file = process.argv[2];
if (!file || !existsSync(file)) {
  console.error('Usage: ops:restore-drill <backup.dump>');
  process.exit(2);
}
const base = new URL(process.env.DATABASE_URL);
const scratch = `fitpack_restore_${Date.now()}`;
const admin = new URL(base);
admin.pathname = '/postgres';
const target = new URL(base);
target.pathname = `/${scratch}`;

const c = new pg.Client({ connectionString: admin.toString() });
await c.connect();
await c.query(`CREATE DATABASE "${scratch}"`);
const started = Date.now();
try {
  execFileSync('pg_restore', ['--no-owner', '--no-privileges', `--dbname=${target}`, file], {
    stdio: 'inherit',
  });
  execFileSync(
    process.execPath,
    [resolve(import.meta.dirname, 'integrity-check.mjs'), target.toString()],
    { stdio: 'inherit' },
  );
  console.log(
    `Restore drill passed in ${((Date.now() - started) / 1000).toFixed(1)} s — record the date in docs/launch-readiness.md.`,
  );
} catch (error) {
  if (error.code === 'ENOENT')
    console.error('pg_restore not found. Install the PostgreSQL 17 client tools.');
  process.exitCode = 1;
} finally {
  await c.query(`DROP DATABASE IF EXISTS "${scratch}"`);
  await c.end();
}
