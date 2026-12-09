import { isOnTime } from './routing.js';

/**
 * Driver indicators from finished work (ADR 027). Times come from the driver's own taps
 * (start, arrive, hand over), so they measure real days, not estimates.
 */
export type TStatsRoute = {
  /** Minute of the dispatch day for an instant (may exceed 1440 after midnight). */
  minuteOf: (at: Date) => number;
  windowStart: number;
  windowEnd: number;
  startedAt: Date | null;
  completedAt: Date | null;
  stops: {
    status: string;
    arrivedAt: Date | null;
    completedAt: Date | null;
    /** The stop's own window (its boxes' windows within the route's window). */
    windowStart: number;
    windowEnd: number;
  }[];
};

export type TDriverStats = {
  routes: number;
  deliveries: number;
  failed: number;
  avgMinutesPerDelivery: number | null;
  avgTravelMinutes: number | null;
  avgStopMinutes: number | null;
  onTimePercent: number | null;
};

const minutes = (from: Date, to: Date) => (to.getTime() - from.getTime()) / 60_000;
const avg = (values: number[]) =>
  values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null;
/** Gaps over 3 hours are breaks or forgotten taps, not driving. */
const PLAUSIBLE = (m: number) => m >= 0 && m <= 180;

export const driverStats = (routes: readonly TStatsRoute[]): TDriverStats => {
  const perDelivery: number[] = [];
  const travel: number[] = [];
  const atStop: number[] = [];
  let deliveries = 0;
  let failed = 0;
  let onTime = 0;
  let started = 0;
  for (const route of routes) {
    if (!route.startedAt) continue;
    started += 1;
    // A whole route under a minute was tapped through (demo data, a test, a catch-up after a
    // dead phone): its outcomes count, its times do not.
    const timed = !route.completedAt || minutes(route.startedAt, route.completedAt) >= 1;
    const handled = route.stops
      .filter((s) => s.completedAt && (s.status === 'COMPLETED' || s.status === 'FAILED'))
      .sort(
        (a, b) =>
          (a.arrivedAt ?? a.completedAt)!.getTime() - (b.arrivedAt ?? b.completedAt)!.getTime(),
      );
    let leftAt = route.startedAt;
    for (const stop of handled) {
      const reached = stop.arrivedAt ?? stop.completedAt!;
      const leg = minutes(leftAt, reached);
      if (timed && PLAUSIBLE(leg)) travel.push(leg);
      if (timed && stop.arrivedAt) {
        const service = minutes(stop.arrivedAt, stop.completedAt!);
        if (PLAUSIBLE(service)) atStop.push(service);
      }
      leftAt = stop.completedAt!;
      if (stop.status === 'COMPLETED') {
        deliveries += 1;
        if (isOnTime(route.minuteOf(stop.completedAt!), stop.windowStart, stop.windowEnd))
          onTime += 1;
      } else {
        failed += 1;
      }
    }
    if (timed && route.completedAt && handled.length > 0) {
      perDelivery.push(minutes(route.startedAt, route.completedAt) / handled.length);
    }
  }
  return {
    routes: started,
    deliveries,
    failed,
    avgMinutesPerDelivery: avg(perDelivery),
    avgTravelMinutes: avg(travel),
    avgStopMinutes: avg(atStop),
    onTimePercent: deliveries ? Math.round((onTime / deliveries) * 100) : null,
  };
};
