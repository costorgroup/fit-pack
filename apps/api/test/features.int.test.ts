import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './helpers.js';
import {
  createStaff,
  createVerifiedCustomer,
  PASSWORD,
  uniqueEmail,
  WEB_ORIGIN,
} from './int-helpers.js';

/** Feature switches (ADR 033): account sign-up can be closed from the admin. */

let app: INestApplication;
let prisma: PrismaService;
const server = () => app.getHttpServer();
type TAgent = Awaited<ReturnType<typeof createStaff>>['agent'];

const admin = (agent: TAgent) => ({
  get: (url: string) => agent.get(url).set('x-fp-client', 'admin'),
  put: (url: string) => agent.put(url).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
});

const register = (email = uniqueEmail()) =>
  request(server())
    .post('/v1/auth/register')
    .send({ email, password: PASSWORD, acceptTerms: true });

const SIGN_UP = '/v1/admin/settings/features/accounts.registration';

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
});
afterAll(async () => {
  // Other test files register customers: always leave sign-up open.
  await prisma?.featureSwitch.deleteMany({ where: { key: 'accounts.registration' } });
  await app?.close();
});

describe('feature switches', () => {
  it('closes and reopens account sign-up, audited, without affecting existing accounts', async () => {
    const superAdmin = admin((await createStaff(app, ['SUPER_ADMIN'])).agent);
    const existing = await createVerifiedCustomer(app);

    const list = (await superAdmin.get('/v1/admin/settings/features').expect(200)).body;
    expect(list).toContainEqual(
      expect.objectContaining({ key: 'accounts.registration', defaultEnabled: true }),
    );

    const closed = (
      await superAdmin
        .put(SIGN_UP)
        .send({ isEnabled: false, reason: 'Test: zatvoreno pre otvaranja' })
        .expect(200)
    ).body;
    expect(closed.find((f: { key: string }) => f.key === 'accounts.registration')).toMatchObject({
      isEnabled: false,
    });

    const publicOff = await request(server()).get('/v1/public/features').expect(200);
    expect(publicOff.body).toEqual({ registrationEnabled: false });
    expect(publicOff.headers['cache-control']).toBe('no-store');

    const refused = await register().expect(403);
    expect(refused.body.code).toBe('REGISTRATION_CLOSED');
    expect(refused.body.message).toContain('zatvoreno');
    // Same answer for an address that already has an account (no enumeration).
    expect((await register(existing.email).expect(403)).body.code).toBe('REGISTRATION_CLOSED');

    // Existing customers still sign in.
    await request(server())
      .post('/v1/auth/login')
      .set('x-fp-client', 'mobile')
      .send({ email: existing.email, password: PASSWORD })
      .expect(200);

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'settings.feature.update', entityId: 'accounts.registration' },
      orderBy: { createdAt: 'desc' },
    });
    expect(audit.reason).toBe('Test: zatvoreno pre otvaranja');

    await superAdmin.put(SIGN_UP).send({ isEnabled: true, reason: 'Test: otvoreno' }).expect(200);
    await register().expect(202);
    expect((await request(server()).get('/v1/public/features').expect(200)).body).toEqual({
      registrationEnabled: true,
    });
  });

  it('is limited to staff with settings.features and validates the request', async () => {
    const support = admin((await createStaff(app, ['SUPPORT'])).agent);
    await support.get('/v1/admin/settings/features').expect(403);
    await support.put(SIGN_UP).send({ isEnabled: false, reason: 'Bez dozvole' }).expect(403);

    const superAdmin = admin((await createStaff(app, ['SUPER_ADMIN'])).agent);
    await superAdmin
      .put('/v1/admin/settings/features/nepostojeca.funkcija')
      .send({ isEnabled: false, reason: 'Ne postoji' })
      .expect(404);
    await superAdmin.put(SIGN_UP).send({ isEnabled: false }).expect(422);
  });
});
