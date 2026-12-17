import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { MAX_FAILED_LOGINS } from '../src/modules/auth/auth.service.js';
import { createTestApp } from './helpers.js';
import { createVerifiedCustomer, PASSWORD, WEB_ORIGIN } from './int-helpers.js';

let app: INestApplication;
let prisma: PrismaService;
const server = () => app.getHttpServer();

const CHROME_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const PHONE = 'okhttp/4.12.0';

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
});
afterAll(async () => app?.close());

const login = (email: string, userAgent: string, password = PASSWORD) => {
  const web = userAgent.startsWith('Mozilla');
  return request(server())
    .post('/v1/auth/login')
    .set('x-fp-client', web ? 'web' : 'mobile')
    .set('Origin', WEB_ORIGIN)
    .set('user-agent', userAgent)
    .send({ email, password });
};

const mails = (email: string, template: string) =>
  prisma.emailOutbox.findMany({
    where: { toEmail: email, template },
    orderBy: { createdAt: 'asc' },
  });

const center = (token: string) =>
  request(server()).get('/v1/me/notifications').set('Authorization', `Bearer ${token}`);

describe('notification center and security notices (ADR 033)', () => {
  it('alerts a sign-in from a new device; "Nisam bio ja" signs everything out', async () => {
    const c = await createVerifiedCustomer(app);
    // The first sign-in after registration is quiet.
    expect(await mails(c.email, 'new_device_sign_in')).toHaveLength(0);

    // The same phone again: known device, nothing.
    const again = await login(c.email, PHONE).expect(200);
    await login(c.email, PHONE).expect(200);
    expect(await mails(c.email, 'new_device_sign_in')).toHaveLength(1); // the first okhttp one
    // A browser on Windows: new device → e-mail and a security notice.
    await login(c.email, CHROME_WINDOWS).expect(200);
    const alerts = await mails(c.email, 'new_device_sign_in');
    expect(alerts).toHaveLength(2);
    expect(alerts[1]!.text).toContain('Chrome na Windows-u');

    const page = (await center(again.body.accessToken).expect(200)).body;
    expect(page.unread).toBeGreaterThanOrEqual(2);
    expect(page.items[0]).toMatchObject({
      category: 'SECURITY',
      title: 'Nova prijava na vaš nalog',
      read: false,
    });
    const read = await request(server())
      .post('/v1/me/notifications/read')
      .set('Authorization', `Bearer ${again.body.accessToken}`)
      .send({ ids: [page.items[0].id] })
      .expect(200);
    expect(read.body.unread).toBe(page.unread - 1);

    // "Nisam bio ja" from the e-mail: every device signed out, a new-password link sent.
    const link = /https?:\/\/\S+\/not-me\?token=(\S+)/.exec(alerts[1]!.text!)![1]!;
    await request(server())
      .post('/v1/auth/not-me')
      .send({ token: decodeURIComponent(link) })
      .expect(204);
    expect(await prisma.userSession.count({ where: { userId: c.userId, revokedAt: null } })).toBe(
      0,
    );
    await center(again.body.accessToken).expect(401);
    expect(await mails(c.email, 'password_reset')).toHaveLength(1);
    await request(server())
      .post('/v1/auth/not-me')
      .send({ token: 'x'.repeat(80) })
      .expect(400);
  });

  it('tells the owner when the account gets locked and when the password changes', async () => {
    const c = await createVerifiedCustomer(app);
    for (let i = 0; i < MAX_FAILED_LOGINS; i += 1) {
      await login(c.email, PHONE, 'pogresna-lozinka-123').expect(401);
    }
    expect(await mails(c.email, 'account_locked')).toHaveLength(1);
    await prisma.user.update({ where: { id: c.userId }, data: { lockedUntil: null } });

    await request(server())
      .post('/v1/auth/change-password')
      .set('Authorization', `Bearer ${c.accessToken}`)
      .send({ currentPassword: PASSWORD, newPassword: 'NovaLozinka-2026!' })
      .expect(204);
    const titles = (
      await prisma.notification.findMany({
        where: { userId: c.userId },
        orderBy: { createdAt: 'asc' },
      })
    ).map((n) => n.title);
    expect(titles).toEqual(['Nalog je privremeno zaključan', 'Lozinka je promenjena']);
  });

  it('lists devices by name', async () => {
    const c = await createVerifiedCustomer(app);
    await login(c.email, CHROME_WINDOWS).expect(200);
    const devices = (
      await request(server())
        .get('/v1/me/sessions')
        .set('Authorization', `Bearer ${c.accessToken}`)
        .expect(200)
    ).body as { deviceLabel: string }[];
    expect(devices.map((d) => d.deviceLabel).sort()).toEqual([
      'Chrome na Windows-u',
      'Mobilna aplikacija',
    ]);
  });
});
