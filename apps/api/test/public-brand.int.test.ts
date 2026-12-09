import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './helpers.js';

// Runs against a real migrated PostgreSQL database (DATABASE_URL).
let app: INestApplication;
let prisma: PrismaService;

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  await prisma.publicBrandSetting.upsert({
    where: { key: 'default' },
    update: {},
    create: { key: 'default', companyName: 'FitPack', accentHex: '#278A58' },
  });
});

afterAll(async () => {
  await app?.close();
});

describe('database connectivity', () => {
  it('reports the database as up', async () => {
    const res = await request(app.getHttpServer()).get('/v1/health').expect(200);
    expect(res.body.checks.database.status).toBe('up');
  });
});

describe('GET /v1/public/brand (PostgreSQL)', () => {
  it('serves the persisted brand settings with public caching', async () => {
    const row = await prisma.publicBrandSetting.findUniqueOrThrow({ where: { key: 'default' } });
    const res = await request(app.getHttpServer()).get('/v1/public/brand').expect(200);
    expect(res.body).toMatchObject({
      companyName: row.companyName,
      accentHex: row.accentHex,
      version: row.version,
    });
    expect(res.body).not.toHaveProperty('id');
    expect(res.headers['cache-control']).toContain('public');
  });
});

describe('database invariants', () => {
  it('rejects a malformed accent color at the database level', async () => {
    await expect(
      prisma.publicBrandSetting.create({
        data: { key: 'invalid-accent-test', companyName: 'X', accentHex: 'green!!' },
      }),
    ).rejects.toThrow();
  });
});
