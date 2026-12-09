import {
  addDays,
  isoWeekday,
  localDateOf,
  localTimeToInstant,
  type TLocalDate,
} from '../../../common/time/local-date.js';

export type TDeliveryMode = 'MULTIPLE_DAILY' | 'DAILY' | 'EVERY_TWO_DAYS';
export type TDaysPerWeek = 5 | 6 | 7;

/** 5 = Monday–Friday, 6 = Monday–Saturday, 7 = every day (ADR 008). */
export const weekdaysFor = (daysPerWeek: TDaysPerWeek): number[] =>
  [1, 2, 3, 4, 5, 6, 7].slice(0, daysPerWeek);

/**
 * Earliest consumption date whose local start is at least `leadHours` after `now` and that
 * falls on a scheduled weekday. A planning estimate: exact cutoffs come from the cutoff
 * engine (Phase 4).
 */
export const firstConsumptionDate = (input: {
  now: Date;
  leadHours: number;
  daysPerWeek: TDaysPerWeek;
}): TLocalDate => {
  const earliest = new Date(input.now.getTime() + input.leadHours * 3_600_000);
  const weekdays = weekdaysFor(input.daysPerWeek);
  let date = localDateOf(input.now);
  for (let i = 0; i < 400; i += 1) {
    if (weekdays.includes(isoWeekday(date)) && localTimeToInstant(date) >= earliest) return date;
    date = addDays(date, 1);
  }
  throw new Error('No consumption date found within 400 days.');
};

/** `count` scheduled consumption dates starting at `first` (inclusive). */
export const consumptionDates = (
  first: TLocalDate,
  count: number,
  daysPerWeek: TDaysPerWeek,
): TLocalDate[] => {
  const weekdays = weekdaysFor(daysPerWeek);
  const dates: TLocalDate[] = [];
  let date = first;
  while (dates.length < count) {
    if (weekdays.includes(isoWeekday(date))) dates.push(date);
    date = addDays(date, 1);
  }
  return dates;
};

export type TDrop = {
  /** Index of the delivery period (0 for DAILY / EVERY_TWO_DAYS). */
  periodIndex: number;
  /** Consumption dates whose meals travel in this drop. */
  consumptionDates: TLocalDate[];
};

/**
 * Groups consumption dates into physical drops (spec §11.3, ADR 008):
 * - DAILY: one drop per consumption day;
 * - MULTIPLE_DAILY: one drop per day and delivery period that carries any package slot;
 * - EVERY_TWO_DAYS: pairs a day with the next scheduled day only when it is the following
 *   calendar day (Fri + Mon are never paired: the horizon would exceed two days).
 */
export const groupDrops = (
  dates: readonly TLocalDate[],
  mode: TDeliveryMode,
  periodCount = 1,
): TDrop[] => {
  if (mode === 'DAILY') return dates.map((d) => ({ periodIndex: 0, consumptionDates: [d] }));
  if (mode === 'MULTIPLE_DAILY') {
    return dates.flatMap((d) =>
      Array.from({ length: Math.max(1, periodCount) }, (_, periodIndex) => ({
        periodIndex,
        consumptionDates: [d],
      })),
    );
  }
  const drops: TDrop[] = [];
  for (let i = 0; i < dates.length; i += 1) {
    const day = dates[i]!;
    const next = dates[i + 1];
    if (next && addDays(day, 1) === next) {
      drops.push({ periodIndex: 0, consumptionDates: [day, next] });
      i += 1;
    } else {
      drops.push({ periodIndex: 0, consumptionDates: [day] });
    }
  }
  return drops;
};

/** Drops for a reference schedule starting on a Monday (used for price-book margins). */
export const referenceDropCount = (
  consumptionDays: number,
  daysPerWeek: TDaysPerWeek,
  mode: TDeliveryMode,
  periodCount: number,
): number =>
  groupDrops(consumptionDates('2026-01-05', consumptionDays, daysPerWeek), mode, periodCount)
    .length;
