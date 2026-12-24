import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addDays,
  fromDbDate,
  localTimeToInstant,
  type TLocalDate,
} from '../src/common/time/local-date.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { RenewalService } from '../src/modules/subscriptions/renewal.service.js';
import { createTestApp } from './helpers.js';
import { opsHelpers } from './ops-helpers.js';

let app: INestApplication;
let prisma: PrismaService;
let renewals: RenewalService;
const ops = opsHelpers(() => app);

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  renewals = app.get(RenewalService);
});
afterAll(async () => app?.close());

type TRenewal = {
  lastDate: TLocalDate;
  nextStartDate: TLocalDate | null;
  orderBy: string | null;
  canRenew: boolean;
  renewedBy: { orderNumber: string } | null;
  options: {
    durationId: string;
    label: string;
    mealDays: number;
    grossAmount: string;
    previousAmount: string | null;
    current: boolean;
  }[];
};

const reminders = (email: string) =>
  prisma.emailOutbox.count({ where: { toEmail: email, template: 'renewal_reminder' } });

describe('renewal (ADR 030)', { timeout: 120_000 }, () => {
  it('shows the deadline and today’s prices, renews in one click right after the plan', async () => {
    const a = await ops.activated([], { pkg: 'PART_LD', durationCode: 'W1' });
    const r = (await a.c.get(`/v1/me/subscriptions/${a.subscriptionId}/renewal`).expect(200))
      .body as TRenewal;
    expect(r.canRenew).toBe(true);
    expect(r.options.map((o) => [o.label, o.mealDays])).toEqual([
      ['7 dana', 5],
      ['21 dan', 15],
    ]);
    const own = r.options.find((o) => o.current)!;
    expect(own.label).toBe('7 dana');
    expect(own.previousAmount).toBe(own.grossAmount); // same price list: no change
    // The next period starts on the first weekday after the last day; ordering is due before it.
    expect(r.nextStartDate! > r.lastDate).toBe(true);
    expect(new Date(r.orderBy!).getTime()).toBeLessThan(
      localTimeToInstant(r.nextStartDate!).getTime(),
    );

    const w3 = r.options.find((o) => o.label === '21 dan')!;
    const quote = (
      await a.c
        .post(`/v1/me/subscriptions/${a.subscriptionId}/renewal`, { durationId: w3.durationId })
        .expect(201)
    ).body;
    expect(quote).toMatchObject({ firstConsumptionDate: r.nextStartDate, consumptionDays: 15 });
    const stored = await prisma.quote.findUniqueOrThrow({ where: { id: quote.id } });
    expect(stored.renewalOfSubscriptionId).toBe(a.subscriptionId);

    // Paying for a 7-day renewal marks the plan as renewed; a second renewal is refused.
    const w1 = (
      await a.c
        .post(`/v1/me/subscriptions/${a.subscriptionId}/renewal`, { durationId: own.durationId })
        .expect(201)
    ).body;
    await a.c
      .post('/v1/checkouts', {
        quoteId: w1.id,
        paymentMethod: 'COD',
        acceptTerms: true,
        acceptCashOnDelivery: true,
      })
      .set('Idempotency-Key', randomUUID())
      .expect(201);
    const after = (await a.c.get(`/v1/me/subscriptions/${a.subscriptionId}/renewal`).expect(200))
      .body as TRenewal;
    expect(after.canRenew).toBe(false);
    expect(after.renewedBy).not.toBeNull();
    await a.c
      .post(`/v1/me/subscriptions/${a.subscriptionId}/renewal`, { durationId: own.durationId })
      .expect(409);

    // Both plans now run back to back: no date is served twice, even after a skip.
    const subs = await prisma.subscription.findMany({
      where: {
        userId: (await prisma.subscription.findUniqueOrThrow({ where: { id: a.subscriptionId } }))
          .userId,
      },
    });
    expect(subs).toHaveLength(2);
    const lastOfFirst = await prisma.consumptionDay.findFirstOrThrow({
      where: { subscriptionId: a.subscriptionId, status: 'SCHEDULED' },
      orderBy: { localDate: 'desc' },
    });
    await a.c.post(`/v1/me/consumption-days/${lastOfFirst.id}/skip`, {}).expect(200);
    const days = await prisma.consumptionDay.findMany({
      where: {
        subscriptionId: { in: subs.map((s) => s.id) },
        status: { in: ['SCHEDULED', 'LOCKED', 'IN_PRODUCTION', 'PACKED'] },
      },
    });
    const dates = days.map((d) => fromDbDate(d.localDate));
    expect(new Set(dates).size).toBe(dates.length);
    expect(dates).toHaveLength(10);
  });

  it('reminds 3 days before the end and again before the deadline, once each', async () => {
    const a = await ops.activated([], { pkg: 'PART_LD', durationCode: 'W1' });
    const sub = await prisma.subscription.findUniqueOrThrow({
      where: { id: a.subscriptionId },
      include: { user: true },
    });
    await a.c
      .put('/v1/me/push-devices', {
        token: `DevPushToken[${randomUUID().replace(/-/g, '').slice(0, 24)}]`,
        platform: 'IOS',
      })
      .expect(200);
    const r = (await a.c.get(`/v1/me/subscriptions/${a.subscriptionId}/renewal`).expect(200))
      .body as TRenewal;
    const firstAt = localTimeToInstant(addDays(r.lastDate, -3), 10 * 60);
    await renewals.sendReminders(firstAt);
    expect(await reminders(sub.user.email)).toBe(1);
    await renewals.sendReminders(new Date(firstAt.getTime() + 15 * 60_000));
    expect(await reminders(sub.user.email)).toBe(1);
    // Home banner while it is not renewed.
    expect(await renewals.banner(sub.userId, sub.id, firstAt)).toMatchObject({
      subscriptionId: sub.id,
      trial: false,
    });

    const lastCall = new Date(new Date(r.orderBy!).getTime() - 6 * 3_600_000);
    await renewals.sendReminders(lastCall);
    await renewals.sendReminders(new Date(lastCall.getTime() + 15 * 60_000));
    expect(await reminders(sub.user.email)).toBe(2);
    const mail = await prisma.emailOutbox.findFirstOrThrow({
      where: { toEmail: sub.user.email, template: 'renewal_reminder' },
      orderBy: { createdAt: 'desc' },
    });
    expect(mail.subject).toContain('Poslednji dan za obnovu');
    expect(
      await prisma.pushOutbox.count({
        where: { userId: sub.userId, template: 'renewal_reminder' },
      }),
    ).toBe(2);
  });

  it('sends nothing when the customer turned renewal reminders off', async () => {
    const a = await ops.activated([], { pkg: 'PART_LD', durationCode: 'W1' });
    await a.c
      .put('/v1/me/notification-preferences', {
        cutoffReminders: true,
        deliveryUpdates: true,
        renewalReminders: false,
        marketing: false,
      })
      .expect(200);
    const sub = await prisma.subscription.findUniqueOrThrow({
      where: { id: a.subscriptionId },
      include: { user: true },
    });
    const r = (await a.c.get(`/v1/me/subscriptions/${a.subscriptionId}/renewal`).expect(200))
      .body as TRenewal;
    await renewals.sendReminders(localTimeToInstant(addDays(r.lastDate, -2), 10 * 60));
    expect(await reminders(sub.user.email)).toBe(0);
  });
});
