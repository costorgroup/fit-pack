import { describe, expect, it } from 'vitest';
import { formatLocalDate, periodsForPlan } from './plans';

describe('plan helpers', () => {
  it('formats local dates without a time-zone shift', () => {
    expect(formatLocalDate('2026-11-30')).toBe('pon 30.11.');
    expect(formatLocalDate('2026-12-06')).toBe('ned 6.12.');
    expect(formatLocalDate('2026-12-06', false)).toBe('6.12.');
  });

  it('selects the one period a plan needs a window for (one delivery per day or two days)', () => {
    const periods = [
      { id: 'd', mode: 'DAILY', slotCodes: ['BREAKFAST', 'LUNCH', 'DINNER'] },
      { id: 'd2', mode: 'DAILY', slotCodes: ['LUNCH'] },
      { id: 't', mode: 'EVERY_TWO_DAYS', slotCodes: ['LUNCH', 'DINNER'] },
    ];
    expect(periodsForPlan(periods, ['LUNCH'], 'DAILY').map((p) => p.id)).toEqual(['d']);
    expect(periodsForPlan(periods, ['DINNER'], 'EVERY_TWO_DAYS').map((p) => p.id)).toEqual(['t']);
    expect(periodsForPlan(periods, ['LUNCH'], null)).toEqual([]);
  });
});

describe('order helpers', () => {
  it('counts down to a cutoff', async () => {
    const { timeUntil } = await import('./orders');
    const now = new Date('2026-11-25T10:00:00Z');
    expect(timeUntil('2026-11-25T10:30:00Z', now)).toBe('za 30 min');
    expect(timeUntil('2026-11-26T10:00:00Z', now)).toBe('za 24 h');
    expect(timeUntil('2026-11-28T13:00:00Z', now)).toBe('za 3 dana');
    expect(timeUntil('2026-11-25T09:00:00Z', now)).toBe('isteklo');
  });
});
