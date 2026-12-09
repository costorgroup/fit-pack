/**
 * Plan configuration labels and pure helpers shared by the customer web app and the mobile
 * app (spec §4.1: no duplicated domain logic). Prices are never computed here — the quote
 * endpoint is the only source of amounts.
 */
import type { TDeliveryMode } from './index';

export const DELIVERY_MODE_LABELS: Record<TDeliveryMode, string> = {
  MULTIPLE_DAILY: 'Dostava po obroku (ukinuto)',
  DAILY: 'Jedna dostava dnevno',
  EVERY_TWO_DAYS: 'Dostava na dva dana',
};

export const DELIVERY_MODE_HINTS: Record<TDeliveryMode, string> = {
  MULTIPLE_DAILY: 'Više se ne nudi; važi samo za ranije porudžbine.',
  DAILY: 'Svi obroci za jedan dan u jednoj dostavi.',
  EVERY_TWO_DAYS: 'Jedna dostava za dva dana — samo obroci odobreni za čuvanje dva dana.',
};

export const PORTION_TIER_LABELS = { STANDARD: 'Standardna', LARGE: 'Velika' } as const;
export type TPortionTier = keyof typeof PORTION_TIER_LABELS;

/** Short labels for compact controls; the full ones below say which weekdays. */
/** 6 days only appears on plans bought before ADR 026. */
export const DAYS_PER_WEEK_SHORT: Record<5 | 6 | 7, string> = {
  5: 'Radnim danima',
  6: '6 dana',
  7: 'Svaki dan',
};

export const DAYS_PER_WEEK_LABELS: Record<5 | 6 | 7, string> = {
  5: 'Radnim danima (pon–pet)',
  6: '6 dana (pon–sub)',
  7: 'Svaki dan, i vikendom',
};

export const ALLERGEN_DECLARATION_LABELS = {
  NONE: 'Nemam alergije na hranu',
  DECLARED: 'Imam alergije na hranu',
  NEEDS_FOLLOW_UP: 'Nisam siguran/na — želim razgovor sa timom',
} as const;
export type TAllergenDeclaration = keyof typeof ALLERGEN_DECLARATION_LABELS;

export type TOptionStatus =
  | 'ELIGIBLE'
  | 'NOT_ELIGIBLE'
  | 'REQUIRES_MANUAL_REVIEW'
  | 'MODE_INCOMPATIBLE'
  | 'NOT_IN_PROGRAM'
  | 'EXCLUDED_PREFERENCE';

export const OPTION_STATUS_LABELS: Record<TOptionStatus, string> = {
  ELIGIBLE: 'Odgovara vama',
  NOT_ELIGIBLE: 'Nije bezbedno za vas',
  REQUIRES_MANUAL_REVIEW: 'Potrebna provera',
  MODE_INCOMPATIBLE: 'Nije za izabranu dostavu',
  NOT_IN_PROGRAM: 'Van programa',
  EXCLUDED_PREFERENCE: 'Sadrži isključeno',
};

export const OPTION_STATUS_TONES: Record<
  TOptionStatus,
  'success' | 'danger' | 'warning' | 'neutral'
> = {
  ELIGIBLE: 'success',
  NOT_ELIGIBLE: 'danger',
  REQUIRES_MANUAL_REVIEW: 'warning',
  MODE_INCOMPATIBLE: 'neutral',
  NOT_IN_PROGRAM: 'neutral',
  EXCLUDED_PREFERENCE: 'neutral',
};

const WEEKDAYS_SHORT = ['pon', 'uto', 'sre', 'čet', 'pet', 'sub', 'ned'];

/** "pon 30.11." for a local business date string (`YYYY-MM-DD`), with no time-zone shift. */
export const formatLocalDate = (date: string, withWeekday = true): string => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const label = `${d}.${m}.`;
  return withWeekday ? `${WEEKDAYS_SHORT[(weekday + 6) % 7]} ${label}` : label;
};

type TPeriodLike = { id: string; mode: string; slotCodes: string[] };

/**
 * The delivery period the customer picks a window for: the single period of the mode that
 * carries the package's meals (ADR 026). Mirrors the server rule; the server re-validates.
 */
export const periodsForPlan = <T extends TPeriodLike>(
  periods: readonly T[],
  packageSlotCodes: readonly string[],
  mode: string | null,
): T[] => {
  if (!mode) return [];
  const codes = new Set(packageSlotCodes);
  const matching = periods.filter(
    (p) => p.mode === mode && p.slotCodes.some((code) => codes.has(code)),
  );
  return matching.slice(0, 1);
};
