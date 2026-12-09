import { type INestApplication, type ModuleMetadata } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.factory.js';
import { loadConfig, type TAppConfig } from '../src/config/env.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { RedisService } from '../src/redis/redis.service.js';

export const testConfig = (overrides: NodeJS.ProcessEnv = {}): TAppConfig =>
  loadConfig({
    NODE_ENV: 'test',
    DATABASE_URL: process.env.DATABASE_URL ?? 'postgresql://test:test@localhost:5432/test',
    REDIS_URL: 'redis://localhost:6379',
    JWT_ACCESS_SECRET: 'test-only-access-secret-0123456789abcdef',
    JWT_REFRESH_SECRET: 'test-only-refresh-secret-0123456789abcdef',
    CORS_ALLOWED_ORIGINS: 'http://localhost:3001',
    API_DOCS_ENABLED: 'false',
    AUTH_RATE_LIMIT_PER_MINUTE: '10000',
    EMAIL_DISPATCHER_ENABLED: 'false',
    PUSH_DISPATCHER_ENABLED: 'false',
    JOBS_ENABLED: 'false',
    ...overrides,
  });

type TFakes = {
  prisma?: Partial<Record<keyof PrismaService, unknown>>;
  redis?: Partial<RedisService>;
};

/** Boots the real HTTP pipeline (guards, filters, pipes) with optional fake dependencies. */
export const createTestApp = async (
  fakes: TFakes = {},
  extraImports: ModuleMetadata['imports'] = [],
  overrides: NodeJS.ProcessEnv = {},
): Promise<INestApplication> => {
  const config = testConfig(overrides);
  const root = AppModule.forRoot(config);
  root.imports = [...(root.imports ?? []), ...extraImports];
  let builder = Test.createTestingModule({ imports: [root] });
  if (fakes.prisma) builder = builder.overrideProvider(PrismaService).useValue(fakes.prisma);
  if (fakes.redis) builder = builder.overrideProvider(RedisService).useValue(fakes.redis);
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication({ logger: false, rawBody: true });
  configureApp(app, config);
  await app.init();
  return app;
};
