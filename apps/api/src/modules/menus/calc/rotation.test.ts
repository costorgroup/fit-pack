import { describe, expect, it } from 'vitest';
import { datesOfDay, resolveDates, rotationDay } from './rotation.js';

describe('menu rotation (ADR 025)', () => {
  const twenty = { id: 'a', lengthDays: 20, startDate: '2026-12-01', endDate: null };

  it('repeats every N days from the start date, weekends included', () => {
    expect(rotationDay(twenty, '2026-11-30')).toBeNull();
    expect(rotationDay(twenty, '2026-12-01')).toBe(1);
    expect(rotationDay(twenty, '2026-12-20')).toBe(20);
    expect(rotationDay(twenty, '2026-12-21')).toBe(1);
    expect(rotationDay(twenty, '2027-01-10')).toBe(1);
    expect(rotationDay({ ...twenty, lengthDays: 1 }, '2027-06-15')).toBe(1);
  });

  it('stops at the end date and lets a successor take over', () => {
    const old = { ...twenty, endDate: '2026-12-09' };
    const next = { id: 'b', lengthDays: 7, startDate: '2026-12-10', endDate: null };
    const map = resolveDates([old, next], '2026-12-08', '2026-12-11');
    expect([...map.entries()]).toEqual([
      ['2026-12-08', { rotationId: 'a', dayIndex: 8 }],
      ['2026-12-09', { rotationId: 'a', dayIndex: 9 }],
      ['2026-12-10', { rotationId: 'b', dayIndex: 1 }],
      ['2026-12-11', { rotationId: 'b', dayIndex: 2 }],
    ]);
  });

  it('lists the dates a rotation day is served on', () => {
    const three = { id: 'c', lengthDays: 3, startDate: '2026-12-01', endDate: null };
    expect(datesOfDay(three, 2, '2026-12-01', '2026-12-10')).toEqual([
      '2026-12-02',
      '2026-12-05',
      '2026-12-08',
    ]);
  });
});
