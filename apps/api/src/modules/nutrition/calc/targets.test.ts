import { describe, expect, it } from 'vitest';
import { activityFactor, ageOn, bmr, estimateTargets, type TTargetInput } from './targets.js';

const base: TTargetInput = {
  sex: 'MALE',
  ageYears: 30,
  heightCm: 180,
  weightKg: 80,
  dailyActivity: 'SEDENTARY',
  trainingDaysPerWeek: 3,
  trainingType: 'STRENGTH',
  goal: 'MAINTAIN',
  pregnantOrBreastfeeding: false,
};

describe('nutrition targets', () => {
  it('uses Mifflin–St Jeor and an activity factor', () => {
    expect(bmr('MALE', 80, 180, 30)).toBe(1780);
    expect(bmr('FEMALE', 60, 165, 30)).toBeCloseTo(1320.25);
    expect(activityFactor('SEDENTARY', 3, 'STRENGTH')).toBeCloseTo(1.305);
    expect(activityFactor('VERY_ACTIVE', 7, 'ENDURANCE')).toBe(2); // capped
    const t = estimateTargets(base);
    expect(t).toMatchObject({
      status: 'OK',
      bmrKcal: 1780,
      maintenanceKcal: 2320,
      targetKcal: 2320,
    });
  });

  it('a deficit of 15% with protein raised, a surplus of 10%', () => {
    const lose = estimateTargets({ ...base, goal: 'LOSE' });
    expect(lose).toMatchObject({ targetKcal: 1970, proteinG: 144, appliedGoal: 'LOSE' });
    const gain = estimateTargets({ ...base, goal: 'GAIN' });
    expect(gain).toMatchObject({ targetKcal: 2560, proteinG: 144 });
    if (gain.status === 'OK')
      expect(gain.proteinG * 4 + gain.fatG * 9 + gain.carbsG * 4).toBeCloseTo(gain.targetKcal, -1);
  });

  it('never goes below the safety floor', () => {
    const small = estimateTargets({
      ...base,
      sex: 'FEMALE',
      weightKg: 52,
      heightCm: 158,
      ageYears: 60,
      trainingDaysPerWeek: 0,
      trainingType: 'NONE',
      goal: 'LOSE',
    });
    expect(small.status === 'OK' && small.targetKcal).toBe(1200);
    expect(small.status === 'OK' && small.notes.length).toBe(1);
  });

  it('withholds a deficit in pregnancy/breastfeeding and when underweight', () => {
    const pregnant = estimateTargets({
      ...base,
      sex: 'FEMALE',
      goal: 'LOSE',
      pregnantOrBreastfeeding: true,
    });
    expect(pregnant).toMatchObject({ appliedGoal: 'MAINTAIN' });
    const thin = estimateTargets({ ...base, weightKg: 55, goal: 'LOSE' });
    expect(thin).toMatchObject({ appliedGoal: 'MAINTAIN' });
  });

  it('gives no targets under 18', () => {
    expect(estimateTargets({ ...base, ageYears: 17 })).toEqual({ status: 'UNDER_18' });
  });

  it('counts full years', () => {
    expect(ageOn('2008-11-27', '2026-11-26')).toBe(17);
    expect(ageOn('2008-11-26', '2026-11-26')).toBe(18);
  });
});
