import { type INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Clock } from '../src/common/time/clock.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './helpers.js';
import request from 'supertest';
import { planHelpers } from './plan-helpers.js';

/**
 * Nutrition profile (ADR 018): consent first, estimated targets for adults only, a weight
 * history, a periodic "anything changed?" prompt, a package fit from real menu calories, and
 * the data leaves with the privacy export and disappears on withdrawal.
 */
let app: INestApplication;
let prisma: PrismaService;
const plans = planHelpers(() => app);

/** Customer with an address in the demo zone, plus the verbs this test needs. */
const customer = async () => {
  const c = await plans.customer();
  const as = (r: request.Test) => r.set('Authorization', `Bearer ${c.accessToken}`);
  return {
    ...c,
    patch: (url: string, body: object) => as(request(app.getHttpServer()).patch(url)).send(body),
    delete: (url: string) => as(request(app.getHttpServer()).delete(url)),
  };
};

beforeAll(async () => {
  app = await createTestApp({ redis: { ping: async () => undefined } });
  prisma = app.get(PrismaService);
});
afterAll(async () => app?.close());

const adult = {
  sex: 'MALE',
  birthDate: '1996-03-10',
  heightCm: 180,
  weightKg: 82,
  dailyActivity: 'SEDENTARY',
  trainingDaysPerWeek: 3,
  trainingType: 'STRENGTH',
  goal: 'LOSE',
  pregnantOrBreastfeeding: false,
  consent: true,
  reminderWeeks: 4,
  source: 'ONBOARDING',
};

describe('nutrition profile', () => {
  it('targets, history, reminders, recommendation, export and withdrawal', async () => {
    const c = await customer();
    const empty = (await c.get('/v1/me/nutrition').expect(200)).body;
    expect(empty).toMatchObject({ profile: null, targetsStatus: 'NO_PROFILE', targets: null });

    const noConsent = await c.put('/v1/me/nutrition', { ...adult, consent: false }).expect(422);
    expect(noConsent.body.fieldErrors.consent).toBeTruthy();

    const saved = (await c.put('/v1/me/nutrition', adult).expect(200)).body;
    expect(saved.targetsStatus).toBe('OK');
    expect(saved.targets.targetKcal).toBeGreaterThan(1500);
    expect(saved.targets.proteinG).toBeGreaterThan(100);
    expect(saved.measurements).toHaveLength(1);
    expect(saved.measurements[0]).toMatchObject({ weightKg: '82', source: 'ONBOARDING' });
    // Body values never reach the audit log.
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'nutrition.profile.create', entityId: c.userId },
    });
    expect(JSON.stringify(audit.after)).not.toContain('82');

    // Saving the same weight again adds no history row; a new weight does.
    await c.put('/v1/me/nutrition', { ...adult, source: 'PROFILE' }).expect(200);
    const updated = (await c.post('/v1/me/nutrition/measurements', { weightKg: 80.5 }).expect(200))
      .body;
    expect(updated.measurements.map((m: { weightKg: string }) => m.weightKg)).toEqual([
      '80.5',
      '82',
    ]);
    expect(updated.reminderDue).toBe(false);

    // Five weeks later the app asks again; "nothing changed" snoozes it.
    const clock = app.get(Clock);
    const realNow = clock.now;
    clock.now = () => new Date(Date.now() + 35 * 24 * 3600 * 1000);
    expect((await c.get('/v1/me/nutrition').expect(200)).body.reminderDue).toBe(true);
    const snoozed = (await c.patch('/v1/me/nutrition/reminder', { snooze: true }).expect(200)).body;
    expect(snoozed.reminderDue).toBe(false);
    clock.now = realNow;

    // Which calorie levels suit this customer (ADR 038): a man who wants to lose weight.
    const fit = (await c.get('/v1/me/nutrition/recommendation').expect(200)).body;
    expect(fit.targetKcal).toBe(updated.targets.targetKcal);
    expect(fit.available).toBe(true);
    expect(fit.levels.map((l: { kcal: number }) => l.kcal)).toEqual([1300, 1600, 2000, 2600, 3000]);
    const recommended = fit.levels.find(
      (l: { portionTier: string }) => l.portionTier === fit.recommendedTier,
    );
    expect(recommended).toMatchObject({ effect: 'LOSE', notAdvised: false });
    expect(fit.levels.at(-1).effect).not.toBe('LOSE');

    const exported = (await c.get('/v1/me/data-export').expect(200)).body;
    expect(exported.nutritionProfile).toMatchObject({ goal: 'LOSE', heightCm: '180' });
    expect(exported.bodyMeasurements).toHaveLength(2);

    const removed = (await c.delete('/v1/me/nutrition').expect(200)).body;
    expect(removed.profile).toBeNull();
    expect(await prisma.bodyMeasurement.count({ where: { userId: c.userId } })).toBe(0);
  });

  it('gives no targets under 18 and no deficit in pregnancy', async () => {
    const c = await customer();
    const teen = (
      await c
        .put('/v1/me/nutrition', { ...adult, birthDate: `${new Date().getFullYear() - 16}-01-01` })
        .expect(200)
    ).body;
    expect(teen).toMatchObject({ targetsStatus: 'UNDER_18', targets: null });
    const rec = (await c.get('/v1/me/nutrition/recommendation').expect(200)).body;
    expect(rec.available).toBe(false);

    const pregnant = (
      await c
        .put('/v1/me/nutrition', {
          ...adult,
          sex: 'FEMALE',
          heightCm: 168,
          weightKg: 70,
          pregnantOrBreastfeeding: true,
        })
        .expect(200)
    ).body;
    expect(pregnant.targets.appliedGoal).toBe('MAINTAIN');
    expect(pregnant.targets.notes.length).toBeGreaterThan(0);
  });
});
