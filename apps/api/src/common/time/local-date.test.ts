import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  isLocalDate,
  isoWeekday,
  localDateOf,
  localTimeToInstant,
  minuteLabel,
} from './local-date.js';

describe('local business dates (Europe/Belgrade)', () => {
  it('derives the local date of an instant, not the UTC date', () => {
    expect(localDateOf(new Date('2026-11-25T23:30:00Z'))).toBe('2026-11-26');
    expect(localDateOf(new Date('2026-07-01T21:59:00Z'))).toBe('2026-07-01');
    expect(localDateOf(new Date('2026-07-01T22:00:00Z'))).toBe('2026-07-02');
  });

  it('converts local midnight to the right instant across DST switches', () => {
    // Winter (UTC+1), the DST start day (midnight still +1), summer (+2), DST end day.
    expect(localTimeToInstant('2026-01-15').toISOString()).toBe('2026-01-14T23:00:00.000Z');
    expect(localTimeToInstant('2026-03-29').toISOString()).toBe('2026-03-28T23:00:00.000Z');
    expect(localTimeToInstant('2026-03-30').toISOString()).toBe('2026-03-29T22:00:00.000Z');
    expect(localTimeToInstant('2026-10-25').toISOString()).toBe('2026-10-24T22:00:00.000Z');
    expect(localTimeToInstant('2026-10-25', 12 * 60).toISOString()).toBe(
      '2026-10-25T11:00:00.000Z',
    );
  });

  it('does calendar arithmetic without DST drift', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(isoWeekday('2026-11-30')).toBe(1);
    expect(isoWeekday('2026-11-29')).toBe(7);
  });

  it('validates date strings and formats minutes', () => {
    expect(isLocalDate('2026-02-29')).toBe(false);
    expect(isLocalDate('2028-02-29')).toBe(true);
    expect(isLocalDate('2026-1-01')).toBe(false);
    expect(minuteLabel(18 * 60)).toBe('18:00');
    expect(minuteLabel(8 * 60 + 30)).toBe('08:30');
  });
});
