import { type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { APP_CONFIG } from '../src/config/config.module.js';
import { type TAppConfig } from '../src/config/env.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { PushDispatcherService } from '../src/modules/push/push-dispatcher.service.js';
import { type IPushSender } from '../src/modules/push/push-sender.js';
import { PushService } from '../src/modules/push/push.service.js';
import { createTestApp } from './helpers.js';
import { createStaff, createVerifiedCustomer, WEB_ORIGIN } from './int-helpers.js';

/**
 * Phone notifications (ADR 021): a phone opts in, a token follows whoever signs in on it,
 * a household member's notification reaches the owner's phone with the member's name, and
 * the dispatcher sends, retries and disables devices the provider no longer knows.
 */
let app: INestApplication;
let prisma: PrismaService;
const token = (seed: string) => `DevPushToken[${seed.replace(/[^A-Za-z0-9]/g, '').slice(0, 24)}]`;

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
});
afterAll(async () => app?.close());

const as = (accessToken: string) => {
  const server = () => app.getHttpServer();
  const auth = (r: request.Test) => r.set('Authorization', `Bearer ${accessToken}`);
  return {
    get: (url: string) => auth(request(server()).get(url)),
    put: (url: string, body: object) => auth(request(server()).put(url)).send(body),
    post: (url: string, body: object = {}) => auth(request(server()).post(url)).send(body),
  };
};

describe('push devices', () => {
  it('registers a phone, moves its token to the next account and stops on request', async () => {
    const ana = await createVerifiedCustomer(app);
    const marko = await createVerifiedCustomer(app);
    const t = token(`a${ana.userId}`);

    await as(ana.accessToken)
      .put('/v1/me/push-devices', { token: 'not-a-token', platform: 'IOS' })
      .expect(422);
    const listed = (
      await as(ana.accessToken)
        .put('/v1/me/push-devices', { token: t, platform: 'IOS', appVersion: '0.0.0' })
        .expect(200)
    ).body;
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ platform: 'IOS', development: true });
    // A real Expo token is accepted too.
    await as(ana.accessToken)
      .put('/v1/me/push-devices', {
        token: `ExponentPushToken[${ana.userId.replace(/-/g, '').slice(0, 22)}]`,
        platform: 'ANDROID',
      })
      .expect(200);

    // Marko signs in on the same phone: the token is now his.
    await as(marko.accessToken)
      .put('/v1/me/push-devices', { token: t, platform: 'IOS' })
      .expect(200);
    expect((await as(ana.accessToken).get('/v1/me/push-devices').expect(200)).body).toHaveLength(1);
    expect((await as(marko.accessToken).get('/v1/me/push-devices').expect(200)).body).toHaveLength(
      1,
    );
    // Ana can not remove Marko's phone; Marko can.
    await as(ana.accessToken).post('/v1/me/push-devices/unregister', { token: t }).expect(201);
    expect(await prisma.pushDevice.count({ where: { token: t } })).toBe(1);
    await as(marko.accessToken).post('/v1/me/push-devices/unregister', { token: t }).expect(201);
    expect(await prisma.pushDevice.count({ where: { token: t } })).toBe(0);

    // Staff sessions never register phones here.
    const staff = await createStaff(app, ['SUPER_ADMIN']);
    await staff.agent
      .put('/v1/me/push-devices')
      .set('x-fp-client', 'admin')
      .set('Origin', WEB_ORIGIN)
      .send({ token: token(`staff${Date.now()}`), platform: 'IOS' })
      .expect(403);
  });

  it("sends a household member's notification to the owner's phone with their name", async () => {
    const owner = await createVerifiedCustomer(app);
    await as(owner.accessToken)
      .put('/v1/me/push-devices', { token: token(`o${owner.userId}`), platform: 'ANDROID' })
      .expect(200);
    const household = (
      await as(owner.accessToken)
        .post('/v1/me/household/members', { displayName: 'Sara' })
        .expect(201)
    ).body;
    const sara = household.people.find((p: { isOwner: boolean }) => !p.isOwner).id as string;

    const push = app.get(PushService);
    const queued = await prisma.$transaction((tx) =>
      push.enqueue(tx, {
        userId: sara,
        template: 'delivery_on_the_way',
        title: 'Dostava je na putu',
        body: 'Stiže oko 12:10–12:40.',
        href: '/deliveries',
      }),
    );
    expect(queued).toBe(1);
    const row = await prisma.pushOutbox.findFirstOrThrow({
      where: { userId: owner.userId },
      orderBy: { createdAt: 'desc' },
    });
    expect(row.title).toBe('Sara: Dostava je na putu');
    expect(row.data).toEqual({ href: '/deliveries', personId: sara });

    // The development inbox shows it by the owner's e-mail.
    const inbox = (
      await request(app.getHttpServer())
        .get('/v1/dev/push-inbox')
        .query({ email: owner.email })
        .expect(200)
    ).body;
    expect(inbox[0]).toMatchObject({ title: 'Sara: Dostava je na putu', status: 'PENDING' });
    // Without a phone nothing is queued.
    const other = await createVerifiedCustomer(app);
    expect(
      await prisma.$transaction((tx) =>
        push.enqueue(tx, { userId: other.userId, template: 'x', title: 't', body: 'b', href: '/' }),
      ),
    ).toBe(0);
  });

  it('dispatches, retries a temporary error and disables a phone the provider no longer knows', async () => {
    const c = await createVerifiedCustomer(app);
    const devices = await Promise.all(
      ['ok', 'retry', 'gone'].map((k) =>
        prisma.pushDevice.create({
          data: { userId: c.userId, token: token(`${k}${c.userId}`), platform: 'IOS' },
        }),
      ),
    );
    const push = app.get(PushService);
    await prisma.$transaction((tx) =>
      push.enqueue(tx, { userId: c.userId, template: 'test', title: 'T', body: 'B', href: '/' }),
    );
    const outcome = new Map([
      [devices[0]!.token, { ok: true as const, ticket: 'ticket-1' }],
      [devices[1]!.token, { ok: false as const, error: 'MessageRateExceeded', deviceGone: false }],
      [devices[2]!.token, { ok: false as const, error: 'DeviceNotRegistered', deviceGone: true }],
    ]);
    const sender: IPushSender = {
      name: 'fake',
      send: async (messages) =>
        messages.map((m) => outcome.get(m.to) ?? { ok: true as const, ticket: null }),
    };
    const dispatcher = new PushDispatcherService(prisma, sender, app.get<TAppConfig>(APP_CONFIG));
    // Other suites may have queued messages too; run until this customer's are handled.
    for (
      let i = 0;
      i < 20 && (await prisma.pushOutbox.count({ where: { userId: c.userId, attempts: 0 } }));
      i += 1
    ) {
      await dispatcher.processBatch();
    }
    const rows = await prisma.pushOutbox.findMany({ where: { userId: c.userId } });
    const byDevice = new Map(rows.map((r) => [r.deviceId, r]));
    expect(byDevice.get(devices[0]!.id)).toMatchObject({
      status: 'SENT',
      providerTicket: 'ticket-1',
    });
    expect(byDevice.get(devices[1]!.id)).toMatchObject({
      status: 'PENDING',
      lastError: 'MessageRateExceeded',
    });
    expect(byDevice.get(devices[2]!.id)).toMatchObject({ status: 'FAILED' });
    const gone = await prisma.pushDevice.findUniqueOrThrow({ where: { id: devices[2]!.id } });
    expect(gone.disabledAt).toBeTruthy();
    // A disabled phone gets nothing new.
    expect(
      await prisma.$transaction((tx) =>
        push.enqueue(tx, { userId: c.userId, template: 'test', title: 'T', body: 'B', href: '/' }),
      ),
    ).toBe(2);
  });
});
