// Docker-free local PostgreSQL for development machines without Docker.
// Runs real PostgreSQL 17 binaries (embedded-postgres) with data in .local/postgres.
// Matches the credentials in .env.example. Stop with Ctrl+C.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, '.local', 'postgres');
const port = Number(process.env.DEV_POSTGRES_PORT ?? 5432);

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'fitpack',
  password: 'fitpack',
  port,
  persistent: true,
  onLog: () => {},
});

const isFresh = !existsSync(join(dataDir, 'PG_VERSION'));
if (isFresh) await pg.initialise();
await pg.start();
if (isFresh) await pg.createDatabase('fitpack');

console.log(`PostgreSQL running on postgresql://fitpack:fitpack@localhost:${port}/fitpack`);
console.log('Redis is not provided by this script; the API reports it as degraded.');

const shutdown = async () => {
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
