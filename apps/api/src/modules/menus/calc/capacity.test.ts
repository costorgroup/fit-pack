import { describe, expect, it } from 'vitest';
import { pickKitchen, utilisation } from './capacity.js';

describe('kitchen capacity', () => {
  const loads: Record<string, Record<string, number>> = {
    a: { '2027-03-01': 95, '2027-03-02': 80 },
    b: { '2027-03-01': 10 },
  };
  const load = (k: string, d: string) => loads[k]?.[d] ?? 0;

  it('keeps the priority kitchen while it has room on every date', () => {
    const r = pickKitchen(
      [
        { id: 'a', capacity: 100 },
        { id: 'b', capacity: 50 },
      ],
      load,
      ['2027-03-02'],
      3,
    );
    expect(r.kitchen?.id).toBe('a');
  });

  it('moves to the next kitchen when any date would exceed capacity', () => {
    const r = pickKitchen(
      [
        { id: 'a', capacity: 100 },
        { id: 'b', capacity: 50 },
      ],
      load,
      ['2027-03-01', '2027-03-02'],
      6,
    );
    expect(r.kitchen?.id).toBe('b');
    expect(r.full.map((k) => k.id)).toEqual(['a']);
  });

  it('returns no kitchen when all are full; unlimited kitchens always fit', () => {
    expect(pickKitchen([{ id: 'a', capacity: 100 }], load, ['2027-03-01'], 6).kitchen).toBeNull();
    expect(pickKitchen([{ id: 'a', capacity: null }], load, ['2027-03-01'], 600).kitchen?.id).toBe(
      'a',
    );
    expect(utilisation(45, 50)).toBeCloseTo(0.9);
    expect(utilisation(45, null)).toBeNull();
  });
});
