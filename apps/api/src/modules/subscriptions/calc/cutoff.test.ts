import { describe, expect, it } from 'vitest';
import {
  anchorsFor,
  cutoffInstant,
  dayCutoffs,
  DEFAULT_POLICIES,
  firstSchedulableDate,
  lockDate,
  nextConsumptionDates,
  pickPolicy,
  type TCutoffPolicy,
} from './cutoff.js';

const none = new Set<string>();
const policy = (over: Partial<TCutoffPolicy>): TCutoffPolicy => ({
  id: 'p',
  operation: 'MEAL_SELECTION',
  deliveryMode: null,
  leadDays: 2,
  localMinute: 14 * 60,
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  ...over,
});

describe('cutoff engine', () => {
  it('locks lead days before the anchor at local time (winter UTC+1)', () => {
    // Monday 30 Nov, 2 days, 14:00 → Saturday 28 Nov 14:00 local = 13:00 UTC.
    expect(cutoffInstant('2026-11-30', policy({}), none).toISOString()).toBe(
      '2026-11-28T13:00:00.000Z',
    );
  });

  it('is DST-aware (summer UTC+2, and across the switch)', () => {
    expect(cutoffInstant('2026-07-15', policy({}), none).toISOString()).toBe(
      '2026-07-13T12:00:00.000Z',
    );
    // Lock date 28 Mar is before the switch (+1); consumption on 30 Mar is after it.
    expect(cutoffInstant('2026-03-30', policy({}), none).toISOString()).toBe(
      '2026-03-28T13:00:00.000Z',
    );
    // Lock date 29 Mar is the switch day itself: 14:00 is already summer time (+2).
    expect(cutoffInstant('2026-03-31', policy({}), none).toISOString()).toBe(
      '2026-03-29T12:00:00.000Z',
    );
  });

  it('moves the lock earlier past kitchen closures (holidays)', () => {
    const closures = new Set(['2027-01-07']); // Orthodox Christmas
    expect(lockDate('2027-01-09', 2, closures)).toBe('2027-01-06');
    expect(lockDate('2027-01-09', 1, closures)).toBe('2027-01-08');
  });

  it('locks both days of a two-day box with the first day', () => {
    const dates = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'];
    const anchors = anchorsFor(dates, 'EVERY_TWO_DAYS');
    expect(anchors.get('2026-12-01')).toBe('2026-11-30');
    expect(anchors.get('2026-12-04')).toBe('2026-12-04');
    expect(anchorsFor(dates, 'DAILY').get('2026-12-01')).toBe('2026-12-01');
    const tuesday = dayCutoffs({
      date: '2026-12-01',
      anchor: anchors.get('2026-12-01')!,
      mode: 'EVERY_TWO_DAYS',
      policies: [],
      closures: none,
      at: new Date('2026-11-25T00:00:00Z'),
    });
    expect(tuesday.selectionCutoffAt.toISOString()).toBe('2026-11-28T13:00:00.000Z');
  });

  it('prefers a mode-specific, then the latest effective policy, else the default', () => {
    const at = new Date('2026-11-25T00:00:00Z');
    const generic = policy({ id: 'g', leadDays: 3 });
    const newer = policy({ id: 'n', leadDays: 1, effectiveFrom: new Date('2026-06-01T00:00:00Z') });
    const future = policy({ id: 'f', effectiveFrom: new Date('2027-01-01T00:00:00Z') });
    const twoDay = policy({ id: 'm', deliveryMode: 'EVERY_TWO_DAYS', leadDays: 3 });
    expect(pickPolicy([generic, newer, future], 'MEAL_SELECTION', 'DAILY', at).id).toBe('n');
    expect(pickPolicy([generic, newer, twoDay], 'MEAL_SELECTION', 'EVERY_TWO_DAYS', at).id).toBe(
      'm',
    );
    expect(pickPolicy([], 'SKIP_DAY', 'DAILY', at)).toBe(DEFAULT_POLICIES[1]);
  });

  it('schedules on plan weekdays, skipping closures and taken days', () => {
    expect(
      nextConsumptionDates({
        from: '2026-12-31',
        count: 3,
        daysPerWeek: 5,
        closures: new Set(['2027-01-01']),
        taken: new Set(['2027-01-04']),
      }),
    ).toEqual(['2026-12-31', '2027-01-05', '2027-01-06']);
  });

  it('moves the first day forward when its cutoff already passed', () => {
    const input = {
      candidate: '2026-11-30',
      daysPerWeek: 5 as const,
      mode: 'DAILY' as const,
      policies: [],
      closures: none,
    };
    // Cutoff for Mon 30 Nov is Sat 28 Nov 14:00 local.
    expect(firstSchedulableDate({ ...input, now: new Date('2026-11-28T12:00:00Z') })).toBe(
      '2026-11-30',
    );
    expect(firstSchedulableDate({ ...input, now: new Date('2026-11-28T13:30:00Z') })).toBe(
      '2026-12-01',
    );
  });
});
