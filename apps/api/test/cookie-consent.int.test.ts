import { type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './helpers.js';
import { opsHelpers, type TStaff } from './ops-helpers.js';

let app: INestApplication;
let prisma: PrismaService;
let admin: TStaff;
let editor: TStaff;
const helpers = opsHelpers(() => app);
const server = () => app.getHttpServer();
const suffix = randomUUID().slice(0, 6);
const created: string[] = [];

type TCategory = { id: string; key: string; status: string; activeEntries: number };
type TConfig = {
  revisionId: string;
  revisionNumber: number;
  categories: {
    key: string;
    version: number;
    required: boolean;
    definitions: { name: string }[];
  }[];
};

const categories = async () =>
  (await admin.get('/v1/admin/privacy/cookies/categories').expect(200)).body as TCategory[];
const categoryId = async (key: string) => (await categories()).find((c) => c.key === key)!.id;

const entry = async (over: object = {}) => ({
  categoryId: await categoryId('analytics'),
  name: `_fp_test_${suffix}_${created.length}`,
  label: 'Merenje posete',
  provider: 'FitPack (test)',
  party: 'FIRST_PARTY',
  technology: 'HTTP_COOKIE',
  purpose: 'Broji posete stranicama radi poboljšanja usluge.',
  durationUnit: 'MONTHS',
  durationValue: 13,
  applications: ['WEBSITE'],
  ...over,
});

const createEntry = async (over: object = {}) => {
  const res = await admin
    .post('/v1/admin/privacy/cookies/definitions', await entry(over))
    .expect(201);
  created.push(res.body.id as string);
  return res.body as { id: string; publishState: string };
};

const draft = async () =>
  (await admin.get('/v1/admin/privacy/cookies/draft').expect(200)).body as {
    publishedNumber: number | null;
    requiredMaterialKeys: string[];
    changes: { kind: string; material: boolean }[];
  };

const publishNow = async (materialKeys: string[] = []) => {
  const d = await draft();
  return admin
    .post('/v1/admin/privacy/cookies/publish', {
      changeSummary: `Test ${suffix}`,
      materialKeys,
      confirm: true,
      expectedNumber: d.publishedNumber,
    })
    .expect(201);
};

const config = async (app_ = 'WEBSITE') =>
  (await request(server()).get(`/v1/privacy/cookies/configuration?app=${app_}`).expect(200))
    .body as TConfig;

const analyticsVersion = async () =>
  (await config()).categories.find((c) => c.key === 'analytics')!.version;

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
  admin = await helpers.staff(['SUPER_ADMIN']);
  editor = await helpers.staff(['CONTENT_EDITOR']);
  // An empty test database has nothing published yet (the test seed leaves that to the tests).
  if ((await draft()).publishedNumber === null) await publishNow();
});

afterAll(async () => {
  // Leave the shared test database without this run's optional entries.
  if (admin && created.length > 0) {
    for (const id of created) {
      await admin.post(`/v1/admin/privacy/cookies/definitions/${id}/archive`, {});
    }
    await publishNow().catch(() => undefined);
  }
  await app?.close();
});

describe('cookie consent administration (ADR 037)', () => {
  it('seeds the four purposes and protects the necessary one', async () => {
    const list = await categories();
    expect(list.map((c) => c.key)).toEqual(
      expect.arrayContaining(['necessary', 'functional', 'analytics', 'marketing']),
    );
    const necessary = list.find((c) => c.key === 'necessary')!;
    await admin
      .post(`/v1/admin/privacy/cookies/categories/${necessary.id}/archive`, {})
      .expect(409);
    await admin
      .post('/v1/admin/privacy/cookies/categories', {
        key: 'necessary',
        label: 'Duplikat',
        description: 'Pokušaj dupliranja ključa.',
        sortOrder: 5,
      })
      .expect(422);
    await admin
      .post('/v1/admin/privacy/cookies/categories', {
        key: 'analytics',
        label: 'Duplikat',
        description: 'Pokušaj dupliranja ključa.',
        sortOrder: 5,
      })
      .expect(409);
  });

  it('validates registry entries and never accepts unknown integrations', async () => {
    await admin
      .post('/v1/admin/privacy/cookies/definitions', await entry({ integrationKey: 'gtag' }))
      .expect(422);
    await admin
      .post(
        '/v1/admin/privacy/cookies/definitions',
        await entry({ privacyPolicyUrl: 'http://insecure.example' }),
      )
      .expect(422);
    await admin
      .post(
        '/v1/admin/privacy/cookies/definitions',
        await entry({ privacyPolicyUrl: 'javascript:alert(1)' }),
      )
      .expect(422);
    await admin
      .post('/v1/admin/privacy/cookies/definitions', await entry({ durationUnit: 'SESSION' }))
      .expect(422);
    const first = await createEntry();
    expect(first.publishState).toBe('NEW');
    await admin
      .post('/v1/admin/privacy/cookies/definitions', await entry({ name: `_FP_TEST_${suffix}_0` }))
      .expect(409);
  });

  it('changes nothing for browsers until a publisher publishes', async () => {
    const before = await request(server()).get('/v1/privacy/cookies/configuration?app=WEBSITE');
    const draftState = await draft();
    expect(draftState.requiredMaterialKeys).toContain('analytics');
    const after = await request(server()).get('/v1/privacy/cookies/configuration?app=WEBSITE');
    expect(after.body).toEqual(before.body);

    await editor
      .post('/v1/admin/privacy/cookies/publish', {
        changeSummary: 'Urednik',
        materialKeys: [],
        confirm: true,
      })
      .expect(403);
    const published = await publishNow();
    expect(published.body.number).toBe((draftState.publishedNumber ?? 0) + 1);
    // Compared field by field with the stored (jsonb) snapshot: unchanged entries read as published.
    const entries = (await admin.get('/v1/admin/privacy/cookies/definitions?state=all').expect(200))
      .body as { id: string; publishState: string }[];
    expect(entries.find((d) => d.id === created[0])?.publishState).toBe('PUBLISHED');

    const web = await config('WEBSITE');
    expect(web.revisionId).toBe(published.body.id);
    const analytics = web.categories.find((c) => c.key === 'analytics');
    expect(analytics?.definitions.map((d) => d.name)).toContain(`_fp_test_${suffix}_0`);
    // Not used by the native app, so not offered there.
    expect((await config('MOBILE')).categories.find((c) => c.key === 'analytics')).toBeUndefined();
    // Snapshots are immutable.
    await expect(
      prisma.cookieConsentRevision.update({
        where: { id: published.body.id },
        data: { changeSummary: 'x' },
      }),
    ).rejects.toThrow();
  });

  it('refuses a publication based on an outdated preview and one without changes', async () => {
    const d = await draft();
    await admin
      .post('/v1/admin/privacy/cookies/publish', {
        changeSummary: 'Zastarelo',
        materialKeys: [],
        confirm: true,
        expectedNumber: (d.publishedNumber ?? 0) - 1,
      })
      .expect(409);
    await admin
      .post('/v1/admin/privacy/cookies/publish', {
        changeSummary: 'Bez izmena',
        materialKeys: [],
        confirm: true,
        expectedNumber: d.publishedNumber,
      })
      .expect(409);
  });

  it('asks again only after a material change', async () => {
    const id = created[0]!;
    const v1 = await analyticsVersion();
    await admin
      .put(
        `/v1/admin/privacy/cookies/definitions/${id}`,
        await entry({
          name: `_fp_test_${suffix}_0`,
          purpose: 'Broji posete svim stranicama sajta.',
        }),
      )
      .expect(200);
    expect((await draft()).requiredMaterialKeys).not.toContain('analytics');
    await publishNow();
    expect(await analyticsVersion()).toBe(v1);

    await admin
      .put(
        `/v1/admin/privacy/cookies/definitions/${id}`,
        await entry({
          name: `_fp_test_${suffix}_0`,
          provider: 'Drugi dobavljač',
          purpose: 'Broji posete svim stranicama sajta.',
        }),
      )
      .expect(200);
    expect((await draft()).requiredMaterialKeys).toContain('analytics');
    await publishNow();
    expect(await analyticsVersion()).toBe(v1 + 1);
  });

  it('will not archive a category that still has entries', async () => {
    const analytics = (await categories()).find((c) => c.key === 'analytics')!;
    expect(analytics.activeEntries).toBeGreaterThan(0);
    await admin
      .post(`/v1/admin/privacy/cookies/categories/${analytics.id}/archive`, {})
      .expect(409);
  });
});

describe('recording a browser decision', () => {
  it('validates choices against the current revision', async () => {
    const cfg = await config();
    const optional = cfg.categories.filter((c) => !c.required).map((c) => c.key);
    const all = Object.fromEntries(optional.map((k) => [k, true]));
    const none = Object.fromEntries(optional.map((k) => [k, false]));
    const post = (body: object) =>
      request(server())
        .post('/v1/privacy/cookies/consent')
        .send({ app: 'WEBSITE', ...body });

    await post({ revisionId: cfg.revisionId, decision: 'CUSTOM', choices: {} }).expect(422);
    await post({
      revisionId: cfg.revisionId,
      decision: 'CUSTOM',
      choices: { ...none, tracking_unknown: true },
    }).expect(422);
    await post({
      revisionId: cfg.revisionId,
      decision: 'CUSTOM',
      choices: { ...none, necessary: false },
    }).expect(422);
    await post({ revisionId: cfg.revisionId, decision: 'ACCEPT_ALL', choices: none }).expect(422);
    const stale = await post({
      revisionId: randomUUID(),
      decision: 'NECESSARY_ONLY',
      choices: none,
    }).expect(409);
    expect(stale.body.code).toBe('CONSENT_REVISION_STALE');

    const accepted = await post({
      revisionId: cfg.revisionId,
      decision: 'ACCEPT_ALL',
      choices: all,
    }).expect(201);
    const consentId = accepted.body.consentId as string;
    expect(accepted.body.choices).toEqual(all);
    const withdrawn = await post({
      revisionId: cfg.revisionId,
      decision: 'WITHDRAW',
      choices: none,
      consentId,
    }).expect(201);
    expect(withdrawn.body.consentId).toBe(consentId);

    const current = await request(server())
      .get(`/v1/privacy/cookies/consent?app=WEBSITE&consentId=${consentId}`)
      .expect(200);
    expect(current.body).toMatchObject({ decision: 'WITHDRAW', choices: none });
    // Another application never sees this browser's decision.
    await request(server())
      .get(`/v1/privacy/cookies/consent?app=APP&consentId=${consentId}`)
      .expect(404);

    const rows = await prisma.cookieConsentReceipt.findMany({ where: { consentId } });
    expect(rows).toHaveLength(2);
    // Receipts carry no user, IP address or browser data.
    expect(Object.keys(rows[0]!).sort()).toEqual(
      [
        'application',
        'choices',
        'consentId',
        'decision',
        'expiresAt',
        'id',
        'recordedAt',
        'revisionId',
      ].sort(),
    );
    await expect(
      prisma.cookieConsentReceipt.update({
        where: { id: rows[0]!.id },
        data: { decision: 'ACCEPT_ALL' },
      }),
    ).rejects.toThrow();
  });
});
