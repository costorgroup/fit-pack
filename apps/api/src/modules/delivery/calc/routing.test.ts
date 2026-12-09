import { describe, expect, it } from 'vitest';
import { DevelopmentMapProvider, haversineKm } from '../map/map-provider.js';
import {
  addressKey,
  cheapestInsertion,
  estimateArrivals,
  etaRange,
  isOnTime,
  orderStops,
  SERVICE_MINUTES,
  simulate,
} from './routing.js';

/** Matrix from a 1-D line of positions (km), 1 km = 2 min. */
const line = (positions: number[]) => {
  const km = positions.map((a) => positions.map((b) => Math.abs(a - b)));
  return { km, minutes: km.map((r) => r.map((d) => d * 2)) };
};

describe('routing', () => {
  it('groups boxes at the same building into one stop', () => {
    const a = { street: 'Kralja Petra I', houseNumber: '12', lat: 44.012345, lng: 20.911111 };
    expect(addressKey({ ...a, street: ' kralja  petra i ' })).toBe(addressKey(a));
    expect(addressKey({ ...a, houseNumber: '14' })).not.toBe(addressKey(a));
  });

  it('orders stops without back-tracking (cheapest insertion)', () => {
    // Kitchen at 0, stops at 5, 1, 3 km along one street.
    const order = cheapestInsertion(3, line([0, 5, 1, 3]));
    expect(order).toEqual([1, 2, 0]);
  });

  it('estimates arrivals inside windows and flags breaches', () => {
    const stops = [
      { key: 'a', windowStart: 18 * 60, windowEnd: 20 * 60 },
      { key: 'b', windowStart: 18 * 60, windowEnd: 18 * 60 + 10 },
    ];
    const r = estimateArrivals(stops, [0, 1], line([0, 2, 12]));
    expect(r.departureMinute).toBe(18 * 60 - 4);
    expect(r.etas[0]).toEqual({ key: 'a', etaMinute: 18 * 60, breach: false });
    // 18:00 + 5 min service + 20 min drive = 18:25 > 18:10.
    expect(r.etas[1]).toEqual({
      key: 'b',
      etaMinute: 18 * 60 + SERVICE_MINUTES + 20,
      breach: true,
    });
    expect(r.distanceKm).toBe(12);
  });

  it('labels the development estimate and keeps it plausible for Kragujevac', async () => {
    const centre = { lat: 44.0128, lng: 20.9114 };
    const north = { lat: 44.0218, lng: 20.9114 }; // ~1 km north
    expect(haversineKm(centre, north)).toBeCloseTo(1, 1);
    const m = await new DevelopmentMapProvider().matrix([centre, north]);
    expect(new DevelopmentMapProvider().name).toBe('development-haversine');
    expect(m.minutes[0]![1]).toBeGreaterThan(3);
    expect(m.minutes[0]![1]).toBeLessThan(4);
  });

  it('counts on time inside the window only', () => {
    expect(isOnTime(19 * 60, 18 * 60, 20 * 60)).toBe(true);
    expect(isOnTime(20 * 60 + 1, 18 * 60, 20 * 60)).toBe(false);
  });

  it('orders by time windows when they overlap (one van, two windows)', () => {
    // Kitchen at 0; stop 0 at 1 km (19:00–21:00), stop 1 at 10 km (18:00–18:30).
    const stops = [
      { key: 'near-late', windowStart: 19 * 60, windowEnd: 21 * 60 },
      { key: 'far-early', windowStart: 18 * 60, windowEnd: 18 * 60 + 30 },
    ];
    const m = line([0, 1, 10]);
    // Travel alone would go to the near stop first and arrive late at the far one.
    expect(cheapestInsertion(2, m)).toEqual([0, 1]);
    const order = orderStops(stops, m);
    expect(order).toEqual([1, 0]);
    expect(estimateArrivals(stops, order, m).etas.every((e) => !e.breach)).toBe(true);
  });

  it('keeps the shortest order when every window is the same', () => {
    const w = { windowStart: 18 * 60, windowEnd: 20 * 60 };
    const stops = [5, 1, 3].map((_, i) => ({ key: String(i), ...w }));
    expect(orderStops(stops, line([0, 5, 1, 3]))).toEqual([1, 2, 0]);
  });

  it('re-estimates live from the current position and time', () => {
    const stops = [
      { key: 'a', windowStart: 18 * 60, windowEnd: 20 * 60 },
      { key: 'b', windowStart: 18 * 60, windowEnd: 20 * 60 },
    ];
    // Left stop a (index 1) at 19:50; b is 10 km (20 min) further: 20:10, late.
    const r = simulate(stops, [1], line([0, 2, 12]), { index: 1, minute: 19 * 60 + 50 });
    expect(r.etas).toEqual([{ key: 'b', etaMinute: 20 * 60 + 10, breach: true }]);
    expect(r.lateMinutes).toBe(10);
    // Still on the way at 20:15: the first arrival cannot be in the past.
    const now = simulate(stops, [1], line([0, 2, 12]), {
      index: 1,
      minute: 19 * 60 + 50,
      notBefore: 20 * 60 + 15,
    });
    expect(now.etas[0]!.etaMinute).toBe(20 * 60 + 15);
  });

  it('reorders the remaining stops from where the courier is', () => {
    // Courier at index 3 (5 km); remaining stops at 1 km and 6 km, same window.
    const w = { windowStart: 18 * 60, windowEnd: 21 * 60 };
    const stops = [
      { key: 'one', ...w },
      { key: 'six', ...w },
    ];
    const m = line([0, 1, 6, 5]);
    expect(orderStops(stops, m, { index: 3, minute: 18 * 60 + 30 })).toEqual([1, 0]);
  });

  it('gives customers a range that narrows as stops are done', () => {
    expect(etaRange(19 * 60, 0, 18 * 60, true)).toEqual({ from: 18 * 60 + 50, to: 19 * 60 + 10 });
    expect(etaRange(19 * 60, 4, 18 * 60, false)).toEqual({
      from: 18 * 60 + 35,
      to: 19 * 60 + 25,
    });
    // Never before the window opens.
    expect(etaRange(18 * 60 + 5, 0, 18 * 60, true).from).toBe(18 * 60);
  });
});
