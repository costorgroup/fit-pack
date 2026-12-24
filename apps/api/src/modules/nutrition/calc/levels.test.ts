import { describe, expect, it } from 'vitest';
import { fitLevels } from './levels.js';
import { estimateTargets, type TTargetInput } from './targets.js';

const man: TTargetInput = {
  sex: 'MALE',
  ageYears: 30,
  heightCm: 180,
  weightKg: 82,
  dailyActivity: 'SEDENTARY',
  trainingDaysPerWeek: 3,
  trainingType: 'STRENGTH',
  goal: 'LOSE',
  pregnantOrBreastfeeding: false,
};
const woman: TTargetInput = {
  ...man,
  sex: 'FEMALE',
  heightCm: 166,
  weightKg: 62,
  trainingDaysPerWeek: 0,
  trainingType: 'NONE',
  dailyActivity: 'LIGHT',
};
const fit = (input: TTargetInput) => {
  const targets = estimateTargets(input);
  if (targets.status !== 'OK') throw new Error('adult expected');
  return { targets, ...fitLevels(input.sex, targets) };
};

describe('fitLevels', () => {
  it('marks levels as losing, keeping or gaining weight and picks by goal (man)', () => {
    const lose = fit(man); // maintenance ≈ 2350 kcal
    expect(lose.levels.map((l) => l.effect)).toEqual(['LOSE', 'LOSE', 'LOSE', 'GAIN', 'GAIN']);
    expect(lose.recommended).toBe('KCAL_2000');
    expect(fit({ ...man, goal: 'GAIN' }).recommended).toBe('KCAL_2600');
  });

  it('picks from the levels offered to women', () => {
    expect(fit(woman).recommended).toBe('KCAL_1600'); // maintenance ≈ 1810 kcal
    expect(fit({ ...woman, goal: 'GAIN' }).recommended).toBe('KCAL_2000');
  });

  it('does not advise levels under the resting need', () => {
    const { levels, targets } = fit(man);
    for (const l of levels) expect(l.notAdvised).toBe(l.kcal < targets.bmrKcal);
    expect(levels[1]).toMatchObject({ portionTier: 'KCAL_1600', notAdvised: true });
  });

  it('never advises a deficit in pregnancy or at a low weight', () => {
    for (const input of [
      { ...woman, pregnantOrBreastfeeding: true },
      { ...woman, weightKg: 48 },
    ]) {
      const { levels, recommended } = fit(input);
      expect(levels.filter((l) => l.effect === 'LOSE').every((l) => l.notAdvised)).toBe(true);
      expect(levels.find((l) => l.portionTier === recommended)!.effect).not.toBe('LOSE');
    }
  });
});
