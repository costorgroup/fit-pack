import { describe, expect, it } from 'vitest';
import { driverStats, type TStatsRoute } from './driver-stats.js';

const day = new Date('2026-12-01T00:00:00Z');
const t = (h: number, m: number) => new Date(day.getTime() + (h * 60 + m) * 60_000);
const minuteOf = (at: Date) => (at.getTime() - day.getTime()) / 60_000;
const stop = (arrive: Date, done: Date, status = 'COMPLETED') => ({
  status,
  arrivedAt: arrive,
  completedAt: done,
  windowStart: 18 * 60,
  windowEnd: 20 * 60,
});

describe('driver indicators (ADR 027)', () => {
  it('averages minutes per delivery, driving between stops and time at the address', () => {
    const route: TStatsRoute = {
      minuteOf,
      windowStart: 18 * 60,
      windowEnd: 20 * 60,
      startedAt: t(17, 50),
      completedAt: t(18, 50),
      stops: [
        stop(t(18, 0), t(18, 5)), // 10 min drive, 5 at the door
        stop(t(18, 15), t(18, 25)), // 10 min drive, 10 at the door
        stop(t(18, 40), t(18, 50), 'FAILED'), // 15 min drive, 10 at the door
      ],
    };
    expect(driverStats([route])).toEqual({
      routes: 1,
      deliveries: 2,
      failed: 1,
      avgMinutesPerDelivery: 20, // 60 min for 3 handled stops
      avgTravelMinutes: 11.7,
      avgStopMinutes: 8.3,
      onTimePercent: 100,
    });
  });

  it('counts late handovers and has no averages without data', () => {
    const late: TStatsRoute = {
      minuteOf,
      windowStart: 18 * 60,
      windowEnd: 20 * 60,
      startedAt: t(19, 30),
      completedAt: null,
      stops: [stop(t(19, 50), t(19, 55)), stop(t(20, 10), t(20, 15))],
    };
    const s = driverStats([late]);
    expect(s.onTimePercent).toBe(50);
    expect(s.avgMinutesPerDelivery).toBeNull(); // route not finished
    expect(driverStats([])).toMatchObject({
      routes: 0,
      avgTravelMinutes: null,
      onTimePercent: null,
    });
  });

  it('counts outcomes but not times of a route tapped through in under a minute', () => {
    const instant: TStatsRoute = {
      minuteOf,
      windowStart: 18 * 60,
      windowEnd: 20 * 60,
      startedAt: t(18, 0),
      completedAt: t(18, 0),
      stops: [stop(t(18, 0), t(18, 0))],
    };
    expect(driverStats([instant])).toMatchObject({
      deliveries: 1,
      onTimePercent: 100,
      avgMinutesPerDelivery: null,
      avgTravelMinutes: null,
      avgStopMinutes: null,
    });
  });
});
