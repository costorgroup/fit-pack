// Writes the OpenAPI document consumed by @fitpack/api-client. Needs no running database:
// Prisma and Redis connect lazily and are never queried here.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from '../app.factory.js';
import { loadConfig } from '../config/env.js';
import { buildOpenApiDocument } from '../openapi.js';

const config = loadConfig({
  DATABASE_URL: 'postgresql://openapi:openapi@localhost:5432/openapi',
  REDIS_URL: 'redis://localhost:6379',
  JWT_ACCESS_SECRET: 'openapi-export-only-not-a-real-secret-000',
  JWT_REFRESH_SECRET: 'openapi-export-only-not-a-real-secret-111',
  API_DOCS_ENABLED: 'false',
});

const app = await createApp(config, { logger: false });
await app.init();
const document = buildOpenApiDocument(app);
const target = resolve(import.meta.dirname, '../../../../packages/api-client/openapi.json');
writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`);
await app.close();
console.log(`OpenAPI document written to ${target}`);
