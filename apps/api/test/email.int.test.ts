import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { APP_CONFIG } from '../src/config/config.module.js';
import type { TAppConfig } from '../src/config/env.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { unsubscribeToken } from '../src/modules/email/unsubscribe.js';
import { createTestApp } from './helpers.js';
import { createVerifiedCustomer } from './int-helpers.js';

let app: INestApplication;
let prisma: PrismaService;
let config: TAppConfig;
const server = () => app.getHttpServer();

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  config = app.get(APP_CONFIG);
});
afterAll(async () => app?.close());

describe('one-click unsubscribe (ADR 031)', () => {
  it('a browser goes to the confirmation page; the POST switches only that e-mail off', async () => {
    const c = await createVerifiedCustomer(app);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: c.email } });
    const token = unsubscribeToken(config.jwt.refreshSecret, user.id, 'renewalReminders');

    // GET (a person or a link scanner) never unsubscribes: it opens the app's page.
    const open = await request(server()).get(`/v1/email/unsubscribe?token=${token}`).expect(302);
    expect(open.headers.location).toBe(
      `${config.webAppUrl}/unsubscribe?token=${encodeURIComponent(token)}`,
    );
    const info = await request(server()).get(`/v1/email/unsubscribe/info?token=${token}`);
    expect(info.body).toEqual({ label: 'Podsetnik za obnovu paketa', off: false });

    // Gmail's one-click POST (form body, no session, no app headers).
    await request(server())
      .post(`/v1/email/unsubscribe?token=${token}`)
      .type('form')
      .send('List-Unsubscribe=One-Click')
      .expect(200, { label: 'Podsetnik za obnovu paketa', off: true });
    const prefs = await prisma.notificationPreference.findUniqueOrThrow({
      where: { userId: user.id },
    });
    expect(prefs).toMatchObject({
      renewalReminders: false,
      cutoffReminders: true,
      deliveryUpdates: true,
    });
  });

  it('refuses a tampered link', async () => {
    const res = await request(server())
      .post('/v1/email/unsubscribe?token=00000000-0000-4000-8000-000000000000.renewalReminders.x')
      .expect(400);
    expect(res.body.code).toBe('TOKEN_INVALID');
  });
});
