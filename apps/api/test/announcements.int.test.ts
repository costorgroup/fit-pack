import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { AnnouncementsService } from '../src/modules/announcements/announcements.service.js';
import { createTestApp } from './helpers.js';
import { createVerifiedCustomer } from './int-helpers.js';
import { opsHelpers, type TStaff } from './ops-helpers.js';

let app: INestApplication;
let prisma: PrismaService;
let service: AnnouncementsService;
let ops: TStaff & { userId: string };
let support: TStaff & { userId: string };
let city: { id: string; name: string };
const helpers = opsHelpers(() => app);
const server = () => app.getHttpServer();

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  service = app.get(AnnouncementsService);
  ops = await helpers.staff(['OPERATIONS_MANAGER']);
  support = await helpers.staff(['SUPPORT']);
  const suffix = randomUUID().slice(0, 6);
  city = await prisma.city.create({
    data: {
      name: `Grad obaveštenja ${suffix}`,
      slug: `obav-${suffix}`,
      code: `O${suffix.slice(0, 5)}`,
      isActive: true,
      centerLat: '44.0',
      centerLng: '21.0',
    },
    select: { id: true, name: true },
  });
});
afterAll(async () => app?.close());

const as = (token: string) => ({
  get: (u: string) => request(server()).get(u).set('Authorization', `Bearer ${token}`),
  put: (u: string, body: object) =>
    request(server()).put(u).set('Authorization', `Bearer ${token}`).send(body),
});

const inCity = async () => {
  const c = await createVerifiedCustomer(app);
  await as(c.accessToken).put('/v1/me/city', { cityId: city.id }).expect(200);
  return c;
};

const draft = (over: object = {}) => ({
  kind: 'MAINTENANCE',
  title: 'Održavanje aplikacije',
  body: 'U nedelju od 02 do 04 h aplikacija neće raditi.\n\nPorudžbine nisu ugrožene.',
  audience: 'CITY_CUSTOMERS',
  cityId: city.id,
  banner: true,
  bannerUntil: new Date(Date.now() + 86_400_000).toISOString(),
  email: true,
  push: true,
  ...over,
});

describe('announcements (ADR 035)', () => {
  it('reaches the chosen city once, by every chosen channel, and shows the banner', async () => {
    const a = await inCity();
    const b = await inCity();
    const elsewhere = await createVerifiedCustomer(app);
    await prisma.pushDevice.create({
      data: { userId: a.userId, token: `ExponentPushToken[${randomUUID()}]`, platform: 'IOS' },
    });

    // Only the two permissions holders may send.
    await support.post('/v1/admin/announcements', draft()).expect(403);
    const created = (await ops.post('/v1/admin/announcements', draft()).expect(201)).body;
    expect(created).toMatchObject({ status: 'DRAFT', cityName: city.name });
    const count = (
      await ops
        .get(`/v1/admin/announcements/audience?audience=CITY_CUSTOMERS&cityId=${city.id}`)
        .expect(200)
    ).body.count;
    expect(count).toBe(2);

    // A draft is not shown and not delivered.
    expect((await as(a.accessToken).get('/v1/me/announcements').expect(200)).body).toEqual([]);
    const published = (
      await ops.post(`/v1/admin/announcements/${created.id}/publish`, {}).expect(200)
    ).body;
    expect(published.status).toBe('SCHEDULED');

    await service.deliverDue();
    const notices = await prisma.notification.findMany({ where: { announcementId: created.id } });
    expect(notices.map((n) => n.userId).sort()).toEqual([a.userId, b.userId].sort());
    expect(notices[0]).toMatchObject({ category: 'ANNOUNCEMENT', title: 'Održavanje aplikacije' });
    const mails = await prisma.emailOutbox.findMany({
      where: { template: 'announcement_maintenance', userId: { in: [a.userId, b.userId] } },
    });
    expect(mails).toHaveLength(2);
    expect(mails[0]!.text).toContain('Porudžbine nisu ugrožene.');
    expect(
      await prisma.pushOutbox.count({
        where: { userId: a.userId, template: 'announcement_maintenance' },
      }),
    ).toBe(1);

    // Once: running the job again sends nothing.
    expect(await service.deliverDue()).toBe(0);
    const sent = await prisma.announcement.findUniqueOrThrow({ where: { id: created.id } });
    expect(sent).toMatchObject({ status: 'SENT', recipientCount: 2 });

    // The banner for the city, not for others; a sent one cannot be edited.
    const banners = (await as(a.accessToken).get('/v1/me/announcements').expect(200)).body;
    expect(banners).toEqual([expect.objectContaining({ id: created.id, kind: 'MAINTENANCE' })]);
    expect((await as(elsewhere.accessToken).get('/v1/me/announcements').expect(200)).body).toEqual(
      [],
    );
    await ops.put(`/v1/admin/announcements/${created.id}`, draft()).expect(409);

    // A customer who joins the city later still sees the banner while it lasts.
    const late = await inCity();
    expect((await as(late.accessToken).get('/v1/me/announcements').expect(200)).body).toHaveLength(
      1,
    );

    // Ending the banner early hides it.
    await ops.post(`/v1/admin/announcements/${created.id}/cancel`, {}).expect(200);
    expect((await as(a.accessToken).get('/v1/me/announcements').expect(200)).body).toEqual([]);
  });

  it('news goes by e-mail only to those who agreed; scheduled ones wait and can be cancelled', async () => {
    const yes = await inCity();
    const no = await inCity();
    await prisma.notificationPreference.upsert({
      where: { userId: yes.userId },
      create: { userId: yes.userId, marketing: true },
      update: { marketing: true },
    });
    const news = (
      await ops
        .post('/v1/admin/announcements', draft({ kind: 'INFO', title: 'Novi meni', banner: false }))
        .expect(201)
    ).body;
    await ops.post(`/v1/admin/announcements/${news.id}/publish`, {}).expect(200);
    await service.deliverDue();
    expect(await prisma.notification.count({ where: { announcementId: news.id } })).toBe(
      await service.count('CITY_CUSTOMERS', city.id),
    );
    const mails = await prisma.emailOutbox.findMany({
      where: { template: 'announcement_info', userId: { in: [yes.userId, no.userId] } },
    });
    expect(mails.map((m) => m.userId)).toEqual([yes.userId]);

    // Scheduled for tomorrow: nothing now; cancelled: never.
    const later = (await ops.post('/v1/admin/announcements', draft({ banner: false })).expect(201))
      .body;
    const sendAt = new Date(Date.now() + 86_400_000).toISOString();
    await ops.post(`/v1/admin/announcements/${later.id}/publish`, { sendAt }).expect(200);
    await service.deliverDue();
    expect(await prisma.notification.count({ where: { announcementId: later.id } })).toBe(0);
    await ops.post(`/v1/admin/announcements/${later.id}/cancel`, {}).expect(200);
    await service.deliverDue(new Date(Date.now() + 2 * 86_400_000));
    expect(await prisma.notification.count({ where: { announcementId: later.id } })).toBe(0);
    expect((await prisma.announcement.findUniqueOrThrow({ where: { id: later.id } })).status).toBe(
      'CANCELLED',
    );

    // Validation: a city is required; a banner needs an end; a cancelled one stays as it is.
    await ops.post('/v1/admin/announcements', draft({ cityId: null })).expect(422);
    await ops.post('/v1/admin/announcements', draft({ bannerUntil: null })).expect(422);
    await ops.post(`/v1/admin/announcements/${later.id}/publish`, {}).expect(409);
  });

  it('audiences: active plans count the household, staff banners stay in the console', async () => {
    const plan = await helpers.activated([], { pkg: 'PART_LD', durationCode: 'W1' });
    const owner = (await as(plan.c.accessToken).get('/v1/me').expect(200)).body.id as string;
    const fresh = await createVerifiedCustomer(app);
    const { audienceWhere } = await import('../src/modules/announcements/announcements.service.js');
    const matches = (id: string) =>
      prisma.user.count({ where: { AND: [{ id }, audienceWhere('ACTIVE_PLAN_CUSTOMERS', null)] } });
    expect(await matches(owner)).toBe(1);
    expect(await matches(fresh.userId)).toBe(0);
    expect(
      await prisma.user.count({
        where: { AND: [{ id: ops.userId }, audienceWhere('STAFF', null)] },
      }),
    ).toBe(1);

    // A sent staff banner: shown in the console, not to customers.
    const staffNote = await prisma.announcement.create({
      data: {
        kind: 'INFO',
        title: 'Nova pravila smene',
        body: 'Od ponedeljka smena počinje u 6.',
        audience: 'STAFF',
        banner: true,
        bannerUntil: new Date(Date.now() + 3_600_000),
        status: 'SENT',
        sentAt: new Date(),
        createdById: ops.userId,
      },
    });
    const forStaff = (await ops.get('/v1/me/announcements').expect(200)).body as { id: string }[];
    expect(forStaff.map((x) => x.id)).toContain(staffNote.id);
    const forCustomer = (await as(fresh.accessToken).get('/v1/me/announcements').expect(200))
      .body as { id: string }[];
    expect(forCustomer.map((x) => x.id)).not.toContain(staffNote.id);
    await prisma.announcement.update({
      where: { id: staffNote.id },
      data: { bannerUntil: new Date() },
    });
  });
});
