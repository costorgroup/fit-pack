import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './helpers.js';
import { createStaff, latestEmail, PASSWORD, uniqueEmail, WEB_ORIGIN } from './int-helpers.js';
import { opsHelpers, type TStaff } from './ops-helpers.js';

// A jurisdiction of its own: documents published here never gate customers of other suites,
// which share the persistent test database and use the default jurisdiction.
const JURISDICTION = `T${randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`;

let app: INestApplication;
let prisma: PrismaService;
let admin: TStaff & { del: (u: string) => request.Test };
let editor: TStaff;
let support: TStaff;
const helpers = opsHelpers(() => app);
const server = () => app.getHttpServer();

const LONG = (title: string) =>
  `## ${title}\n\nOvo je tekst za proveru rada sistema, dovoljno dug da prođe proveru dužine.`;

type TItem = { documentVersionId: string; action: 'ACCEPTED' | 'ACKNOWLEDGED' };

const register = (email: string, legalAcceptances?: TItem[]) =>
  request(server())
    .post('/v1/auth/register')
    .send({ email, password: PASSWORD, acceptTerms: true, legalAcceptances });

const signIn = async (email: string) => {
  const { code } = await latestEmail(prisma, email, 'email_verification');
  await request(server()).post('/v1/auth/verify-email').send({ email, code }).expect(204);
  const login = await request(server())
    .post('/v1/auth/login')
    .set('x-fp-client', 'mobile')
    .send({ email, password: PASSWORD })
    .expect(200);
  const token = login.body.accessToken as string;
  return {
    userId: login.body.user.id as string,
    get: (u: string) => request(server()).get(u).set('Authorization', `Bearer ${token}`),
    post: (u: string, body: object) =>
      request(server()).post(u).set('Authorization', `Bearer ${token}`).send(body),
  };
};

const draft = async (type: string, versionLabel: string, requiresReview = true) => {
  const res = await admin
    .post('/v1/admin/legal/documents', {
      type,
      versionLabel,
      title: `${type} ${versionLabel}`,
      content: LONG(versionLabel),
      requiresReview,
      changeSummary: `Izmene ${versionLabel}`,
    })
    .expect(201);
  return res.body.id as string;
};

const publish = (id: string, expectedActiveId?: string | null) =>
  admin.post(`/v1/admin/legal/documents/${id}/publish`, {
    confirm: true,
    ...(expectedActiveId !== undefined ? { expectedActiveId } : {}),
  });

let termsV1: string;
let privacyV1: string;

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } }, [], {
    LEGAL_JURISDICTION: JURISDICTION,
  });
  prisma = app.get(PrismaService);
  const { agent } = await createStaff(app, ['SUPER_ADMIN']);
  admin = {
    get: (u) => agent.get(u).set('x-fp-client', 'admin'),
    post: (u, body = {}) =>
      agent.post(u).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN).send(body),
    put: (u, body) => agent.put(u).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN).send(body),
    patch: (u, body) =>
      agent.patch(u).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN).send(body),
    del: (u) => agent.delete(u).set('x-fp-client', 'admin').set('Origin', WEB_ORIGIN),
  };
  editor = await helpers.staff(['CONTENT_EDITOR']);
  support = await helpers.staff(['SUPPORT']);
});
afterAll(async () => app?.close());

describe('legal documents (ADR 037)', () => {
  it('shows nothing in force before publication, and registration still works outside production', async () => {
    expect((await request(server()).get('/v1/legal/documents').expect(200)).body).toEqual([]);
    await request(server()).get('/v1/legal/documents/TERMS_AND_CONDITIONS').expect(404);
    await register(uniqueEmail('nodocs')).expect(202);
  });

  it('limits management to legal roles and publication to publishers', async () => {
    await support.get('/v1/admin/legal/documents').expect(403);
    const id = (
      await editor
        .post('/v1/admin/legal/documents', {
          type: 'COOKIE_POLICY',
          versionLabel: 'urednik-1',
          title: 'Politika kolačića',
          content: LONG('Kolačići'),
          requiresReview: false,
        })
        .expect(201)
    ).body.id as string;
    await editor.post(`/v1/admin/legal/documents/${id}/publish`, { confirm: true }).expect(403);
  });

  it('refuses raw HTML, unsafe links and duplicate labels', async () => {
    const base = { type: 'TERMS_AND_CONDITIONS', title: 'Uslovi', requiresReview: true };
    const html = await admin
      .post('/v1/admin/legal/documents', {
        ...base,
        versionLabel: 'html-1',
        content: '## Uslovi\n\n<script>alert(1)</script> i još teksta',
      })
      .expect(422);
    expect(html.body.code).toBe('VALIDATION_FAILED');
    await admin
      .post('/v1/admin/legal/documents', {
        ...base,
        versionLabel: 'link-1',
        content: '## Uslovi\n\n[klik](javascript:alert(1)) i još malo teksta',
      })
      .expect(422);
    await draft('TERMS_AND_CONDITIONS', 'dup-1');
    await admin
      .post('/v1/admin/legal/documents', { ...base, versionLabel: 'dup-1', content: LONG('x') })
      .expect(409);
  });

  it('publishes atomically and keeps published text immutable', async () => {
    termsV1 = await draft('TERMS_AND_CONDITIONS', '2027-01');
    privacyV1 = await draft('PRIVACY_POLICY', '2027-01');
    await publish(termsV1, null).expect(201);
    await publish(privacyV1).expect(201);

    const docs = (await request(server()).get('/v1/legal/documents').expect(200)).body as {
      id: string;
      requiredAction: string;
      contentHash: string;
    }[];
    expect(docs.map((d) => d.id).sort()).toEqual([termsV1, privacyV1].sort());
    expect(docs.find((d) => d.id === termsV1)).toMatchObject({ requiredAction: 'ACCEPTED' });
    expect(docs.find((d) => d.id === privacyV1)).toMatchObject({ requiredAction: 'ACKNOWLEDGED' });
    expect(docs[0]!.contentHash).toMatch(/^[0-9a-f]{64}$/);

    await admin
      .put(`/v1/admin/legal/documents/${termsV1}`, {
        type: 'TERMS_AND_CONDITIONS',
        versionLabel: '2027-01',
        title: 'Promenjeno',
        content: LONG('promena'),
        requiresReview: true,
      })
      .expect(409);
    // The database refuses it too, not only the service.
    await expect(
      prisma.legalDocumentVersion.update({ where: { id: termsV1 }, data: { title: 'x' } }),
    ).rejects.toThrow();
    await expect(prisma.legalDocumentVersion.delete({ where: { id: termsV1 } })).rejects.toThrow();
  });

  it('lets only one of two concurrent publications win', async () => {
    const a = await draft('COOKIE_POLICY', 'race-a', false);
    const b = await draft('COOKIE_POLICY', 'race-b', false);
    const active = (
      await request(server())
        .get('/v1/legal/documents/COOKIE_POLICY')
        .catch(() => null)
    )?.body?.id as string | undefined;
    const results = await Promise.all([publish(a, active ?? null), publish(b, active ?? null)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const activeRows = await prisma.legalDocumentVersion.count({
      where: { jurisdiction: JURISDICTION, type: 'COOKIE_POLICY', status: 'ACTIVE' },
    });
    expect(activeRows).toBe(1);
  });

  it('requires the exact versions in force at registration and records the evidence', async () => {
    const email = uniqueEmail('legal');
    await register(email).expect(422);
    const wrongAction = await register(email, [
      { documentVersionId: termsV1, action: 'ACKNOWLEDGED' },
      { documentVersionId: privacyV1, action: 'ACKNOWLEDGED' },
    ]).expect(422);
    expect(wrongAction.body.code).toBe('VALIDATION_FAILED');
    await register(email, [
      { documentVersionId: termsV1, action: 'ACCEPTED' },
      { documentVersionId: privacyV1, action: 'ACKNOWLEDGED' },
    ]).expect(202);
    const user = await prisma.user.findUniqueOrThrow({
      where: { email },
      include: { legalAcceptances: true },
    });
    expect(
      user.legalAcceptances.map((a) => [a.documentVersionId, a.action, a.context]).sort(),
    ).toEqual(
      [
        [privacyV1, 'ACKNOWLEDGED', 'REGISTRATION'],
        [termsV1, 'ACCEPTED', 'REGISTRATION'],
      ].sort(),
    );
    expect(user.legalAcceptances[0]!.contentHash).toMatch(/^[0-9a-f]{64}$/);
    // Evidence is append-only.
    await expect(
      prisma.userLegalAcceptance.update({
        where: { id: user.legalAcceptances[0]!.id },
        data: { context: 'X' },
      }),
    ).rejects.toThrow();
  });

  it('gates ordinary use after a material update until the person accepts it', async () => {
    const email = uniqueEmail('gate');
    await register(email, [
      { documentVersionId: termsV1, action: 'ACCEPTED' },
      { documentVersionId: privacyV1, action: 'ACKNOWLEDGED' },
    ]).expect(202);
    const customer = await signIn(email);
    await customer.get('/v1/me/addresses').expect(200);
    expect((await customer.get('/v1/legal/status').expect(200)).body).toEqual({
      allowed: true,
      outstanding: [],
    });

    const termsV2 = await draft('TERMS_AND_CONDITIONS', '2027-02', true);
    await publish(termsV2, termsV1).expect(201);

    const blocked = await customer.get('/v1/me/addresses').expect(403);
    expect(blocked.body.code).toBe('LEGAL_ACCEPTANCE_REQUIRED');
    // Account, support, billing history and the review itself stay reachable.
    await customer.get('/v1/me').expect(200);
    await customer.get('/v1/me/orders').expect(200);
    await customer.get('/v1/me/support/threads').expect((r) => expect(r.status).not.toBe(403));
    const status = (await customer.get('/v1/legal/status').expect(200)).body;
    expect(status.allowed).toBe(false);
    // Only the changed document is asked for.
    expect(status.outstanding.map((o: { type: string }) => o.type)).toEqual([
      'TERMS_AND_CONDITIONS',
    ]);
    expect(status.outstanding[0].document.id).toBe(termsV2);

    const stale = await customer
      .post('/v1/legal/acceptances', {
        items: [{ documentVersionId: termsV1, action: 'ACCEPTED' }],
      })
      .expect(409);
    expect(stale.body.code).toBe('LEGAL_VERSION_STALE');
    await customer
      .post('/v1/legal/acceptances', {
        items: [{ documentVersionId: termsV2, action: 'ACKNOWLEDGED' }],
      })
      .expect(422);
    // Declining (not confirming) leaves no record and keeps the gate.
    expect(
      await prisma.userLegalAcceptance.count({
        where: { userId: customer.userId, documentVersionId: termsV2 },
      }),
    ).toBe(0);

    const ok = await customer
      .post('/v1/legal/acceptances', {
        items: [{ documentVersionId: termsV2, action: 'ACCEPTED' }],
      })
      .expect(201);
    expect(ok.body).toEqual({ allowed: true, outstanding: [] });
    // A repeated submission is idempotent.
    await customer
      .post('/v1/legal/acceptances', {
        items: [{ documentVersionId: termsV2, action: 'ACCEPTED' }],
      })
      .expect(201);
    expect(
      await prisma.userLegalAcceptance.count({
        where: { userId: customer.userId, documentVersionId: termsV2 },
      }),
    ).toBe(1);
    await customer.get('/v1/me/addresses').expect(200);
  });

  it('does not gate anyone for a non-material correction or a cookie policy update', async () => {
    const email = uniqueEmail('minor');
    const docs = (await request(server()).get('/v1/legal/documents').expect(200)).body as {
      id: string;
      type: string;
    }[];
    const current = (type: string) => docs.find((d) => d.type === type)!.id;
    await register(email, [
      { documentVersionId: current('TERMS_AND_CONDITIONS'), action: 'ACCEPTED' },
      { documentVersionId: current('PRIVACY_POLICY'), action: 'ACKNOWLEDGED' },
    ]).expect(202);
    const customer = await signIn(email);

    const privacyV2 = await draft('PRIVACY_POLICY', '2027-01a', false);
    await publish(privacyV2).expect(201);
    await publish(await draft('COOKIE_POLICY', 'kolacici-2', true)).expect(201);
    await customer.get('/v1/me/addresses').expect(200);

    // A new registration must confirm what is in force now; the older version is stale.
    const late = await register(uniqueEmail('late'), [
      { documentVersionId: current('TERMS_AND_CONDITIONS'), action: 'ACCEPTED' },
      { documentVersionId: privacyV1, action: 'ACKNOWLEDGED' },
    ]).expect(409);
    expect(late.body.code).toBe('LEGAL_VERSION_STALE');
  });

  it('never gates staff and reports completion only as counts', async () => {
    await admin.get('/v1/admin/legal/documents').expect(200);
    const stats = (await admin.get('/v1/admin/legal/documents/stats').expect(200)).body as {
      type: string;
      confirmed: number;
      customers: number;
    }[];
    expect(stats.map((s) => s.type).sort()).toEqual(['PRIVACY_POLICY', 'TERMS_AND_CONDITIONS']);
    for (const s of stats) {
      expect(s.confirmed).toBeGreaterThan(0);
      expect(Object.keys(s)).not.toContain('userId');
    }
  });

  it('keeps every published version readable and discards drafts without deleting them', async () => {
    const versions = (
      await request(server()).get('/v1/legal/documents/TERMS_AND_CONDITIONS/versions').expect(200)
    ).body as { id: string; status: string }[];
    expect(versions.map((v) => v.status)).toEqual(['ACTIVE', 'SUPERSEDED']);
    await request(server()).get(`/v1/legal/documents/versions/${termsV1}`).expect(200);

    const id = await draft('TERMS_AND_CONDITIONS', 'odbacen-1');
    await request(server()).get(`/v1/legal/documents/versions/${id}`).expect(404);
    await request(server()).delete(`/v1/admin/legal/documents/${id}`).expect(401);
    expect((await admin.del(`/v1/admin/legal/documents/${id}`).expect(200)).body.status).toBe(
      'DISCARDED',
    );
    await publish(id).expect(409);
    // Still there for the audit trail.
    expect(await prisma.legalDocumentVersion.count({ where: { id } })).toBe(1);
  });
});
