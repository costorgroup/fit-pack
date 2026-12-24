import {
  CALORIE_TIERS,
  LEVELS_BY_SEX,
  type TCalorieTier,
  tierKcal,
} from '../../catalog/calc/calorie-levels.js';
import { KCAL_FLOOR, type TGoal, type TSex, type TTargets } from './targets.js';

/** What eating at a level does for this person, compared with their maintenance energy. */
export type TLevelFit = {
  portionTier: TCalorieTier;
  kcal: number;
  effect: TGoal;
  /** Difference from maintenance, e.g. -15 = 15% less. */
  differencePercent: number;
  /** Below the resting need or the safe minimum, or a deficit where none is advised. */
  notAdvised: boolean;
};

/** Within ±8% of maintenance a level keeps the weight: estimates are no finer than that. */
const MAINTAIN_BAND = 8;
/** A faster change than this is not recommended while a gentler level exists. */
const MAX_DIFFERENCE = 30;

/**
 * Every calorie level for one person (ADR 038), and the pick for their goal: the closest to the
 * target among advised levels of the goal's kind, otherwise the closest advised level.
 */
export const fitLevels = (
  sex: TSex,
  targets: Extract<TTargets, { status: 'OK' }>,
): { levels: TLevelFit[]; recommended: TCalorieTier | null } => {
  const minimum = Math.max(targets.bmrKcal, KCAL_FLOOR[sex]);
  const levels = CALORIE_TIERS.map((portionTier): TLevelFit => {
    const kcal = tierKcal(portionTier);
    const differencePercent = Math.round((kcal / targets.maintenanceKcal - 1) * 100);
    const effect: TGoal =
      differencePercent < -MAINTAIN_BAND
        ? 'LOSE'
        : differencePercent > MAINTAIN_BAND
          ? 'GAIN'
          : 'MAINTAIN';
    return {
      portionTier,
      kcal,
      effect,
      differencePercent,
      notAdvised: kcal < minimum || (effect === 'LOSE' && !targets.deficitAdvised),
    };
  });
  const offered = levels.filter((l) => LEVELS_BY_SEX[sex].includes(l.portionTier));
  const advised = offered.filter((l) => !l.notAdvised);
  const matching = advised.filter(
    (l) => l.effect === targets.appliedGoal && Math.abs(l.differencePercent) <= MAX_DIFFERENCE,
  );
  const distance = (l: TLevelFit) => Math.abs(l.kcal - targets.targetKcal);
  const pick = [...(matching.length ? matching : advised)].sort(
    (a, b) => distance(a) - distance(b) || a.kcal - b.kcal,
  )[0];
  return { levels, recommended: pick?.portionTier ?? null };
};
