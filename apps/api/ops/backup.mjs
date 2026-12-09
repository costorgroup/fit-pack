// Logical backup with the PostgreSQL client tools (custom format, compressed).
//   pnpm --filter @fitpack/api ops:backup [outDir]
// Requires pg_dump 17 on PATH (server / CI image). Keep backups encrypted and off-site.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const envFile = resolve(import.meta.dirname, '../../../.env');
if (!process.env.DATABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);
const url = process.env.DATABASE_URL;
const outDir = resolve(process.argv[2] ?? join(import.meta.dirname, '../../../.local/backups'));
mkdirSync(outDir, { recursive: true });
const file = join(outDir, `fitpack-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`);
try {
  execFileSync(
    'pg_dump',
    ['--format=custom', '--no-owner', '--no-privileges', `--file=${file}`, url],
    { stdio: 'inherit' },
  );
} catch (error) {
  if (error.code === 'ENOENT') {
    console.error(
      'pg_dump not found. Install the PostgreSQL 17 client tools (e.g. apt install postgresql-client-17).',
    );
    process.exit(2);
  }
  throw error;
}
console.log(`Backup written: ${file} (${(statSync(file).size / 1024).toFixed(0)} KiB)`);
