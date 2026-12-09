import { addDays, daysBetween, type TLocalDate } from '../../../common/time/local-date.js';

/**
 * Menu rotation (ADR 025): a published menu of `lengthDays` days repeats from `startDate`
 * until `endDate` (null = until a successor starts). Day k serves every date with
 * ((date − startDate) mod lengthDays) + 1 = k.
 */
export type TRotation = {
  id: string;
  lengthDays: number;
  startDate: TLocalDate;
  endDate: TLocalDate | null;
};

/** Rotation day (1 … lengthDays) serving `date`, or null outside the rotation's dates. */
export const rotationDay = (r: TRotation, date: TLocalDate): number | null => {
  if (date < r.startDate || (r.endDate !== null && date > r.endDate)) return null;
  const offset = daysBetween(r.startDate, date);
  return (offset % r.lengthDays) + 1;
};

/**
 * Which rotation and day serve each date of `from … to`. With several candidates (only
 * possible for archived history) the latest start wins, as at publication time.
 */
export const resolveDates = (
  rotations: readonly TRotation[],
  from: TLocalDate,
  to: TLocalDate,
): Map<TLocalDate, { rotationId: string; dayIndex: number }> => {
  const ordered = [...rotations].sort((a, b) => b.startDate.localeCompare(a.startDate));
  const out = new Map<TLocalDate, { rotationId: string; dayIndex: number }>();
  for (let date = from; date <= to; date = addDays(date, 1)) {
    for (const r of ordered) {
      const dayIndex = rotationDay(r, date);
      if (dayIndex !== null) {
        out.set(date, { rotationId: r.id, dayIndex });
        break;
      }
    }
  }
  return out;
};

/** Dates in `from … to` on which rotation day `dayIndex` is served (for previews). */
export const datesOfDay = (
  r: TRotation,
  dayIndex: number,
  from: TLocalDate,
  to: TLocalDate,
): TLocalDate[] => {
  const out: TLocalDate[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    if (rotationDay(r, date) === dayIndex) out.push(date);
  }
  return out;
};
