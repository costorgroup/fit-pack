import { minuteLabel } from '../../common/time/local-date.js';

export const MODE_LABELS = {
  MULTIPLE_DAILY: 'Dostava po obroku (ukinuto)',
  DAILY: 'Jedna dostava dnevno',
  EVERY_TWO_DAYS: 'Dostava na dva dana',
} as const;

/** Modes that can be configured and offered (ADR 026: per-meal delivery is gone). */
export const MODE_ORDER = ['DAILY', 'EVERY_TWO_DAYS'] as const;
export const OFFERED_DAYS = [5, 7] as const;
export const isOfferedCombo = (p: { deliveryMode: string; daysPerWeek: number }) =>
  (MODE_ORDER as readonly string[]).includes(p.deliveryMode) &&
  (OFFERED_DAYS as readonly number[]).includes(p.daysPerWeek);

export const TIER_LABELS = { STANDARD: 'standardna porcija', LARGE: 'velika porcija' } as const;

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
