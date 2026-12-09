import { Body, Controller, Get, Module, Post } from '@nestjs/common';
import { IsEmail, IsString, MinLength } from 'class-validator';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { type INestApplication } from '@nestjs/common';
import { Public, RequirePermissions } from '../src/common/auth/auth.decorators.js';
import { createTestApp } from './helpers.js';

class ProbeDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;
}

@Controller('probe')
class ProbeController {
  @Get('private')
  privateRoute() {
    return { ok: true };
  }

  @Get('admin')
  @RequirePermissions('pricing.publish')
  adminRoute() {
    return { ok: true };
  }

  @Post('validate')
  @Public()
  validate(@Body() body: ProbeDto) {
    return body;
  }
}

@Module({ controllers: [ProbeController] })
class ProbeModule {}

const healthyPrisma = { $queryRaw: async () => [{ '?column?': 1 }] };
const healthyRedis = { ping: async () => undefined };
const failing = async () => {
  throw new Error('connect ECONNREFUSED');
};

let app: INestApplication | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe('GET /v1/health', () => {
  it('reports ok when every dependency is up', async () => {
    app = await createTestApp({ prisma: healthyPrisma, redis: healthyRedis });
    const res = await request(app.getHttpServer()).get('/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.checks.database.status).toBe('up');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('reports degraded (200) when only Redis is down', async () => {
    app = await createTestApp({ prisma: healthyPrisma, redis: { ping: failing } });
    const res = await request(app.getHttpServer()).get('/v1/health').expect(200);
    expect(res.body.status).toBe('degraded');
    expect(res.body.checks.redis).toMatchObject({ status: 'down', error: 'Error' });
  });

  it('reports down (503) when the database is unreachable, without leaking details', async () => {
    app = await createTestApp({ prisma: { $queryRaw: failing }, redis: healthyRedis });
    const res = await request(app.getHttpServer()).get('/v1/health').expect(503);
    expect(res.body.status).toBe('down');
    expect(JSON.stringify(res.body)).not.toContain('ECONNREFUSED');
  });
});

describe('HTTP pipeline', () => {
  it('returns the error envelope for unknown routes', async () => {
    app = await createTestApp({ prisma: healthyPrisma, redis: healthyRedis });
    const res = await request(app.getHttpServer())
      .get('/v1/does-not-exist')
      .set('x-request-id', 'client-req-12345')
      .expect(404);
    expect(res.body).toEqual({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Traženi resurs ne postoji.',
      requestId: 'client-req-12345',
    });
  });

  it('denies non-public routes by default', async () => {
    app = await createTestApp({ prisma: healthyPrisma, redis: healthyRedis }, [ProbeModule]);
    const res = await request(app.getHttpServer()).get('/v1/probe/private').expect(401);
    expect(res.body.code).toBe('AUTH_REQUIRED');
    await request(app.getHttpServer()).get('/v1/probe/admin').expect(401);
  });

  it('validates DTOs with per-field Serbian-envelope errors and rejects unknown fields', async () => {
    app = await createTestApp({ prisma: healthyPrisma, redis: healthyRedis }, [ProbeModule]);
    const res = await request(app.getHttpServer())
      .post('/v1/probe/validate')
      .send({ email: 'not-an-email', password: 'short', isAdmin: true })
      .expect(422);
    expect(res.body.code).toBe('VALIDATION_FAILED');
    expect(Object.keys(res.body.fieldErrors).sort()).toEqual(['email', 'isAdmin', 'password']);
  });

  it('allows configured CORS origins only', async () => {
    app = await createTestApp({ prisma: healthyPrisma, redis: healthyRedis });
    const allowed = await request(app.getHttpServer())
      .get('/v1/health')
      .set('Origin', 'http://localhost:3001');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3001');
    const denied = await request(app.getHttpServer())
      .get('/v1/health')
      .set('Origin', 'https://evil.example');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
    // Browsers preflight checkout requests that carry an Idempotency-Key.
    const preflight = await request(app.getHttpServer())
      .options('/v1/checkouts')
      .set('Origin', 'http://localhost:3001')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,idempotency-key,x-fp-client');
    expect(preflight.headers['access-control-allow-headers']).toContain('idempotency-key');
  });
});

describe('GET /v1/public/brand', () => {
  it('returns 404 with the error envelope when brand settings are missing', async () => {
    app = await createTestApp({
      prisma: { publicBrandSetting: { findUnique: async () => null } } as never,
      redis: healthyRedis,
    });
    const res = await request(app.getHttpServer()).get('/v1/public/brand').expect(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});
