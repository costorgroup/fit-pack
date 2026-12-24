import {
  CALORIE_TIER_NAMES,
  isCalorieTier,
  tierKcal,
  type TPortionTier,
} from '../catalog/calc/calorie-levels.js';
import { minuteLabel } from '../../common/time/local-date.js';

export const MODE_LABELS = {
  MULTIPLE_DAILY: 'Dostava po obroku (ukinuto)',
  DAILY: 'Jedna dostava dnevno',
  EVERY_TWO_DAYS: 'Dostava na dva dana',
} as const;

/** Modes that can be configured and offered (ADR 026: per-meal delivery is gone). */
export const MODE_ORDER = ['DAILY', 'EVERY_TWO_DAYS'] as const;
export const OFFERED_DAYS = [5, 7] as const;
/** Sold today: a calorie level (ADR 038) with offered delivery and days (ADR 026). */
export const isOfferedCombo = (p: {
  deliveryMode: string;
  daysPerWeek: number;
  portionTier: string;
}) =>
  isCalorieTier(p.portionTier) &&
  (MODE_ORDER as readonly string[]).includes(p.deliveryMode) &&
  (OFFERED_DAYS as readonly number[]).includes(p.daysPerWeek);

/** Partial packages have the same meals as a full day of the level, only fewer of them. */
export const tierLabel = (tier: TPortionTier, kind: 'FULL_DAY' | 'PARTIAL') => {
  if (!isCalorieTier(tier)) return tier === 'LARGE' ? 'velika porcija' : 'standardna porcija';
  return kind === 'FULL_DAY'
    ? `${CALORIE_TIER_NAMES[tier]} · ${tierKcal(tier)} kcal dnevno`
    : `${CALORIE_TIER_NAMES[tier]} · obroci za dan od ${tierKcal(tier)} kcal`;
};

export const WEEKDAY_NAMES = [
  'ponedeljak',
  'utorak',
  'sreda',
  'četvrtak',
  'petak',
  'subota',
  'nedelja',
] as const;

export const windowLabel = (w: { startMinute: number; endMinute: number; dayOffset: number }) =>
  `${minuteLabel(w.startMinute)}–${minuteLabel(w.endMinute)}${w.dayOffset === -1 ? ' (veče pre)' : ''}`;
