/**
 * Local business dates (`YYYY-MM-DD`, Europe/Belgrade by default) kept separate from UTC
 * instants (spec §4.4, §18.5). Calendar arithmetic runs on UTC midnights, so DST never shifts
 * a date; converting a local date to an instant uses the zone's real offset on that day.
 */
export const BUSINESS_TIMEZONE = 'Europe/Belgrade';

export type TLocalDate = string;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const isLocalDate = (value: string): value is TLocalDate => {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === value;
};

/** Local calendar date of an instant in a time zone. */
export const localDateOf = (instant: Date, timeZone = BUSINESS_TIMEZONE): TLocalDate =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);

/** `@db.Date` values arrive as UTC midnights. */
export const fromDbDate = (value: Date): TLocalDate => value.toISOString().slice(0, 10);
export const toDbDate = (value: TLocalDate): Date => new Date(`${value}T00:00:00.000Z`);

export const addDays = (date: TLocalDate, days: number): TLocalDate => {
  const d = toDbDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromDbDate(d);
};

export const daysBetween = (from: TLocalDate, to: TLocalDate): number =>
  Math.round((toDbDate(to).getTime() - toDbDate(from).getTime()) / 86_400_000);

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export const isoWeekday = (date: TLocalDate): number => {
  const day = toDbDate(date).getUTCDay();
  return day === 0 ? 7 : day;
};

/** Offset of `timeZone` from UTC at `instant`, in minutes (e.g. +60 in Belgrade winter). */
export const zoneOffsetMinutes = (instant: Date, timeZone = BUSINESS_TIMEZONE): number => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(instant)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60_000);
};

/** The instant a local wall-clock time occurs (minutes after local midnight). */
export const localTimeToInstant = (
  date: TLocalDate,
  minuteOfDay = 0,
  timeZone = BUSINESS_TIMEZONE,
): Date => {
  const naive = toDbDate(date).getTime() + minuteOfDay * 60_000;
  let instant = new Date(naive - zoneOffsetMinutes(new Date(naive), timeZone) * 60_000);
  // Re-check once: the offset at the result can differ across a DST switch.
  instant = new Date(naive - zoneOffsetMinutes(instant, timeZone) * 60_000);
  return instant;
};

/** "08:00" style label for minutes after midnight. */
export const minuteLabel = (minute: number): string =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
