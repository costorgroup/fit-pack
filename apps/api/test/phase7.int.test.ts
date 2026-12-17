import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { localDateOf } from '../src/common/time/local-date.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { base32Decode, hotp, stepAt } from '../src/modules/auth/mfa/totp.js';
import { FISCAL_PROVIDER, type IFiscalProvider } from '../src/modules/fiscal/fiscal-provider.js';
import { FiscalService } from '../src/modules/fiscal/fiscal.service.js';
import { NotificationsService } from '../src/modules/privacy/notifications.service.js';
import { createTestApp } from './helpers.js';
import { createStaff, PASSWORD, WEB_ORIGIN } from './int-helpers.js';
import { opsHelpers, type TStaff } from './ops-helpers.js';

/**
 * Phase 7: refunds/credit with fiscal receipts and reconciliation, staff two-factor sign-in,
 * website content, privacy flows, reminders, metrics and the readiness check.
 */
let app: INestApplication;
let prisma: PrismaService;
const ops = opsHelpers(() => app);
let admin: TStaff & { userId: string };

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  admin = await ops.staff(['SUPER_ADMIN']);
});
afterAll(async () => app?.close());

const today = () => localDateOf(new Date());

describe('refunds, credit, fiscal receipts and reconciliation', () => {
  it('fiscalises the card payment, refunds partly to the card and the rest as credit', async () => {
    const a = await ops.activated([], { method: 'CARD' });
    const order = await prisma.order.findUniqueOrThrow({ where: { id: a.orderId } });
    expect(order.paymentStatus).toBe('PAID');
    const advance = await prisma.fiscalDocument.findFirstOrThrow({
      where: { orderId: a.orderId, type: 'ADVANCE_SALE' },
    });
    expect(advance.status).toBe('PENDING');

    // The provider is down once: the document fails, backs off, and a staff retry issues it.
    const fiscal = app.get(FiscalService);
    const provider = app.get<IFiscalProvider>(FISCAL_PROVIDER);
    const issue = provider.issue.bind(provider);
    provider.issue = async () => {
      throw new Error('ESIR nedostupan (test)');
    };
    await fiscal.processDue(new Date(), 200);
    const failed = await prisma.fiscalDocument.findUniqueOrThrow({ where: { id: advance.id } });
    expect(failed).toMatchObject({
      status: 'FAILED',
      attempts: 1,
      lastError: 'ESIR nedostupan (test)',
    });
    expect(failed.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
    provider.issue = issue;
    await admin.post(`/v1/admin/fiscal-documents/${advance.id}/retry`).expect(204);
    await fiscal.processDue(new Date(), 200);
    const issued = await prisma.fiscalDocument.findUniqueOrThrow({ where: { id: advance.id } });
    expect(issued.status).toBe('ISSUED');
    expect(issued.receiptNumber).toMatch(/^DEV-ADV-/);
    await expect(
      prisma.fiscalDocument.update({ where: { id: advance.id }, data: { amount: '1' } }),
    ).rejects.toThrow();

    // Refunds: limited to what was paid; partial to the card, the rest as credit.
    const total = Number(order.totalAmount);
    const support = await ops.staff(['SUPPORT']);
    await support
      .post(`/v1/admin/orders/${a.orderId}/refunds`, {
        amount: '100.00',
        method: 'ORIGINAL_PAYMENT',
        reason: 'Test',
      })
      .expect(403);
    await admin
      .post(`/v1/admin/orders/${a.orderId}/refunds`, {
        amount: (total + 1).toFixed(2),
        method: 'ORIGINAL_PAYMENT',
        reason: 'Previše',
      })
      .expect(422);
    await admin
      .post(`/v1/admin/orders/${a.orderId}/refunds`, {
        amount: '100.00',
        method: 'CASH',
        reason: 'Pogrešan način',
      })
      .expect(422);
    const partial = (
      await admin
        .post(`/v1/admin/orders/${a.orderId}/refunds`, {
          amount: '500.00',
          method: 'ORIGINAL_PAYMENT',
          reason: 'Neuspela dostava 1. dana',
        })
        .expect(201)
    ).body;
    expect(partial).toMatchObject({ status: 'SUCCEEDED', amount: '500.00' });
    expect(partial.providerReference).toMatch(/^dev_refund_/);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: a.orderId } })).paymentStatus).toBe(
      'PARTIALLY_REFUNDED',
    );
    expect(
      await prisma.fiscalDocument.count({
        where: { refundId: partial.id, type: 'ADVANCE_REFUND' },
      }),
    ).toBe(1);

    const rest = (total - 500).toFixed(2);
    await admin
      .post(`/v1/admin/orders/${a.orderId}/refunds`, {
        amount: rest,
        method: 'CREDIT',
        reason: 'Otkazan plan — kredit',
      })
      .expect(201);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: a.orderId } })).paymentStatus).toBe(
      'REFUNDED',
    );
    const credit = (await a.c.get('/v1/me/credit').expect(200)).body;
    expect(credit.balance).toBe(rest);
    // Credit is money too: append-only and never below zero.
    const entry = await prisma.customerCreditEntry.findFirstOrThrow({
      where: { userId: order.userId },
    });
    await expect(prisma.customerCreditEntry.delete({ where: { id: entry.id } })).rejects.toThrow();
    await expect(
      prisma.customerCreditEntry.create({
        data: { userId: order.userId, amount: (-(Number(rest) + 1)).toFixed(2), reason: 'x' },
      }),
    ).rejects.toThrow();
    await admin
      .post(`/v1/admin/orders/${a.orderId}/refunds`, {
        amount: '1.00',
        method: 'CREDIT',
        reason: 'Još',
      })
      .expect(422);

    // Reconciliation: our payment, refund and receipts match (no issue mentions this order).
    await fiscal.processDue(new Date(), 200);
    const rec = (
      await admin.get(`/v1/admin/finance/reconciliation?from=${today()}&to=${today()}`).expect(200)
    ).body;
    expect(Number(rec.captured)).toBeGreaterThanOrEqual(total);
    expect(Number(rec.refunded)).toBeGreaterThanOrEqual(500);
    expect(
      rec.issues.filter((i: { orderNumber: string | null }) => i.orderNumber === order.number),
    ).toEqual([]);
    const events = await prisma.orderEvent.findMany({ where: { orderId: a.orderId } });
    expect(events.filter((e) => e.type === 'REFUNDED')).toHaveLength(2);
  });
});

describe('staff two-factor sign-in', () => {
  const login = (email: string, otp?: string) =>
    request(app.getHttpServer())
      .post('/v1/auth/login')
      .set('x-fp-client', 'admin')
      .set('Origin', WEB_ORIGIN)
      .send({ email, password: PASSWORD, ...(otp ? { otp } : {}) });

  it('enrolls with an authenticator, then requires a fresh code or a recovery code', async () => {
    const { agent, email } = await createStaff(app, ['KITCHEN_MANAGER']);
    const as = (r: request.Test) => r.set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN);
    const setup = (await as(agent.post('/v1/me/mfa/setup')).expect(200)).body;
    expect(setup.otpauthUrl).toContain('otpauth://totp/');
    const secret = base32Decode(setup.secret);
    await as(agent.post('/v1/me/mfa/confirm')).send({ code: '000000' }).expect(422);
    const now = new Date();
    const confirmed = (
      await as(agent.post('/v1/me/mfa/confirm'))
        .send({ code: hotp(secret, stepAt(now)) })
        .expect(200)
    ).body;
    expect(confirmed.recoveryCodes).toHaveLength(8);
    const stored = await prisma.userMfa.findFirstOrThrow({ where: { user: { email } } });
    expect(stored.secretCiphertext).not.toContain(setup.secret);

    expect((await login(email).expect(401)).body.code).toBe('MFA_REQUIRED');
    await login(email, '123456').expect(401);
    // The confirmation used this step; the next step's code works once.
    const next = hotp(secret, stepAt(now) + 1);
    await login(email, next).expect(200);
    await login(email, next).expect(401);
    await login(email, confirmed.recoveryCodes[0]).expect(200);
    await login(email, confirmed.recoveryCodes[0]).expect(401);
    const status = (await as(agent.get('/v1/me/mfa')).expect(200)).body;
    expect(status).toMatchObject({ enabled: true, recoveryCodesLeft: 7 });
  });

  it('blocks admin work until enrollment when policy requires it; metrics need the token', async () => {
    const strict = await createTestApp({ redis: { ping: async () => undefined } }, [], {
      STAFF_MFA_REQUIRED: 'true',
      METRICS_TOKEN: 'test-metrics-token-0123456789abcdef',
    });
    try {
      const { agent } = await createStaff(strict, ['SUPER_ADMIN']);
      const as = (r: request.Test) => r.set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN);
      const blocked = await as(agent.get('/v1/admin/system/readiness')).expect(403);
      expect(blocked.body.code).toBe('MFA_ENROLLMENT_REQUIRED');
      const me = (await as(agent.get('/v1/me')).expect(200)).body;
      expect(me.mfaEnrollmentRequired).toBe(true);
      const setup = (await as(agent.post('/v1/me/mfa/setup')).expect(200)).body;
      await as(agent.post('/v1/me/mfa/confirm'))
        .send({ code: hotp(base32Decode(setup.secret), stepAt(new Date())) })
        .expect(200);
      const ready = (await as(agent.get('/v1/admin/system/readiness')).expect(200)).body;
      expect(ready.items.find((i: { key: string }) => i.key === 'staff-mfa').status).toBe('PASS');

      await request(strict.getHttpServer()).get('/v1/metrics').expect(401);
      const metrics = await request(strict.getHttpServer())
        .get('/v1/metrics')
        .set('Authorization', 'Bearer test-metrics-token-0123456789abcdef')
        .expect(200);
      expect(metrics.text).toContain('fitpack_http_requests_total{method="GET",status="2xx"}');
      expect(metrics.text).toContain('fitpack_fiscal_documents');
    } finally {
      await strict.close();
    }
    await request(app.getHttpServer()).get('/v1/metrics').expect(404);
  });
});

describe('website content', () => {
  it('publishes pages deliberately and flags unreviewed legal texts', async () => {
    const editor = await ops.staff(['CONTENT_EDITOR']);
    const support = await ops.staff(['SUPPORT']);
    await support.get('/v1/admin/content/pages').expect(403);
    const slug = `test-${randomUUID().slice(0, 8)}`;
    const page = (
      await editor
        .post('/v1/admin/content/pages', {
          slug,
          kind: 'LEGAL',
          title: 'Test uslovi',
          body: '## Naslov\nTekst.',
        })
        .expect(201)
    ).body;
    await request(app.getHttpServer()).get(`/v1/public/pages/${slug}`).expect(404);
    await editor.post(`/v1/admin/content/pages/${page.id}/publish`).expect(201);
    const pub = (await request(app.getHttpServer()).get(`/v1/public/pages/${slug}`).expect(200))
      .body;
    expect(pub).toMatchObject({ title: 'Test uslovi', pendingLegalReview: true });
    await editor
      .post(`/v1/admin/content/pages/${page.id}/legal-review`, {
        reviewer: 'Advokat Test, Kragujevac',
      })
      .expect(201);
    expect(
      (await request(app.getHttpServer()).get(`/v1/public/pages/${slug}`)).body.pendingLegalReview,
    ).toBe(false);
    // A changed legal text needs a new review.
    const edited = (
      await editor
        .put(`/v1/admin/content/pages/${page.id}`, {
          slug,
          kind: 'LEGAL',
          title: 'Test uslovi',
          body: '## Naslov\nIzmenjen tekst.',
        })
        .expect(200)
    ).body;
    expect(edited).toMatchObject({ version: 2, legalReviewedAt: null });
    // Seeded FAQ is public; drafts are not.
    const faq = (await request(app.getHttpServer()).get('/v1/public/faq').expect(200)).body;
    expect(faq.length).toBeGreaterThan(0);
    expect(faq.every((f: { isPublished: boolean }) => f.isPublished)).toBe(true);
    const terms = (await request(app.getHttpServer()).get('/v1/public/pages/terms').expect(200))
      .body;
    expect(terms.pendingLegalReview).toBe(true);
  });
});

describe('privacy, preferences and reminders', () => {
  it('exports data, keeps preferences and anonymises only when nothing is open', async () => {
    const active = await ops.activated(['MILK']);
    const blocked = (
      await active.c.post('/v1/me/deletion-request', { message: 'Molim brisanje' }).expect(201)
    ).body;
    const exportRes = await active.c.get('/v1/me/data-export').expect(200);
    expect(exportRes.headers['content-disposition']).toContain('attachment');
    expect(exportRes.body.allergens).toContain('Mleko');
    expect(exportRes.body.orders).toHaveLength(1);
    // Active plan: the request waits.
    const res = await admin
      .post(`/v1/admin/privacy-requests/${blocked.id}/complete`, { note: 'Pokušaj' })
      .expect(409);
    expect(res.body.message).toContain('Aktivan plan');

    const { customer } = (await import('./plan-helpers.js')).planHelpers(() => app);
    const c = await customer();
    const prefs = (await c.get('/v1/me/notification-preferences').expect(200)).body;
    expect(prefs).toEqual({
      cutoffReminders: true,
      deliveryUpdates: true,
      renewalReminders: true,
      marketing: false,
    });
    await c
      .put('/v1/me/notification-preferences', {
        cutoffReminders: false,
        deliveryUpdates: true,
        marketing: true,
      })
      .expect(200);
    const me = await prisma.user.findFirstOrThrow({
      where: { id: (await c.get('/v1/me').expect(200)).body.id },
      include: { customerProfile: true },
    });
    expect(me.customerProfile?.marketingConsentAt).not.toBeNull();
    const req = (await c.post('/v1/me/deletion-request', {}).expect(201)).body;
    await admin
      .post(`/v1/admin/privacy-requests/${req.id}/complete`, {
        note: 'Identitet potvrđen, nema obaveza',
      })
      .expect(201);
    const gone = await prisma.user.findUniqueOrThrow({
      where: { id: me.id },
      include: { customerProfile: true, addresses: true },
    });
    expect(gone.email).toMatch(/@deleted\.invalid$/);
    expect(gone.status).toBe('DISABLED');
    expect(gone.customerProfile?.displayName).toBeNull();
    expect(gone.addresses.every((a) => a.street === 'Obrisano' && a.deletedAt)).toBe(true);
    await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ email: me.email, password: PASSWORD })
      .expect(401);
  });

  it('reminds once before a cutoff when a meal still needs a choice, respecting preferences', async () => {
    const a = await ops.activated();
    const b = await ops.activated();
    const notifications = app.get(NotificationsService);
    const soon = new Date(Date.now() + 3 * 3_600_000);
    for (const sub of [a, b]) {
      const day = await prisma.consumptionDay.findFirstOrThrow({
        where: { subscriptionId: sub.subscriptionId, status: 'SCHEDULED' },
        orderBy: { localDate: 'asc' },
      });
      await prisma.consumptionDay.update({
        where: { id: day.id },
        data: { selectionCutoffAt: soon },
      });
      await prisma.mealSelection.updateMany({
        where: { consumptionDayId: day.id },
        data: { status: 'ACTION_REQUIRED' },
      });
    }
    const userB = (await prisma.subscription.findUniqueOrThrow({ where: { id: b.subscriptionId } }))
      .userId;
    await prisma.notificationPreference.create({ data: { userId: userB, cutoffReminders: false } });
    // Both have a phone with notifications on (ADR 021): only A gets a push, once.
    const ownerOf = async (subscriptionId: string) =>
      (await prisma.subscription.findUniqueOrThrow({ where: { id: subscriptionId } })).userId;
    for (const sub of [a, b]) {
      await prisma.pushDevice.create({
        data: {
          userId: await ownerOf(sub.subscriptionId),
          token: `DevPushToken[${sub.subscriptionId.replace(/-/g, '').slice(0, 20)}]`,
          platform: 'IOS',
        },
      });
    }
    await notifications.sendCutoffReminders();
    await notifications.sendCutoffReminders();
    const userA = (await prisma.subscription.findUniqueOrThrow({ where: { id: a.subscriptionId } }))
      .userId;
    expect(
      await prisma.emailOutbox.count({
        where: { userId: userA, template: 'meal_choice_reminder' },
      }),
    ).toBe(1);
    expect(
      await prisma.emailOutbox.count({
        where: { userId: userB, template: 'meal_choice_reminder' },
      }),
    ).toBe(0);
    const pushA = await prisma.pushOutbox.findMany({
      where: { userId: userA, template: 'meal_choice_reminder' },
    });
    expect(pushA).toHaveLength(1);
    expect(pushA[0]!.data).toMatchObject({ href: '/calendar' });
    expect(
      await prisma.pushOutbox.count({ where: { userId: userB, template: 'meal_choice_reminder' } }),
    ).toBe(0);
  });
});

describe('analytics, alerts and readiness', () => {
  it('reports the period against the previous one and lists launch blockers', async () => {
    const kitchenId = await ops.kitchenId();
    const summary = (
      await admin
        .get(`/v1/admin/kitchens/${kitchenId}/analytics?from=${today()}&to=${today()}`)
        .expect(200)
    ).body;
    const sales = summary.groups.find((g: { key: string }) => g.key === 'sales');
    expect(
      Number(sales.metrics.find((m: { key: string }) => m.key === 'orders').value),
    ).toBeGreaterThan(0);
    expect(summary.previousTo < summary.from).toBe(true);
    expect(summary.daily).toHaveLength(1);
    const support = await ops.staff(['SUPPORT']);
    await support
      .get(`/v1/admin/kitchens/${kitchenId}/analytics?from=${today()}&to=${today()}`)
      .expect(403);
    const alerts = (await support.get('/v1/admin/alerts').expect(200)).body;
    expect(Array.isArray(alerts)).toBe(true);

    const ready = (await admin.get('/v1/admin/system/readiness').expect(200)).body;
    expect(ready.blockers).toBeGreaterThan(0);
    expect(ready.items.find((i: { key: string }) => i.key === 'provider-payment').status).toBe(
      'BLOCKER',
    );
    // Terms are versioned legal documents (ADR 037); none is in force in the test database.
    expect(
      ready.items.find((i: { key: string }) => i.key === 'legal-TERMS_AND_CONDITIONS').status,
    ).toBe('BLOCKER');
    expect(ready.items.find((i: { key: string }) => i.key === 'cookie-consent')).toBeTruthy();
    await support.get('/v1/admin/system/readiness').expect(403);
  });
});
