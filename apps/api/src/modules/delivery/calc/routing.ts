import type { TTravelMatrix } from '../map/map-provider.js';

/** Minutes spent at each stop (park, walk, hand over, collect cash). */
export const SERVICE_MINUTES = 5;

export type TStopInput = {
  key: string;
  /** Accepted two-hour window, minutes after local midnight of the dispatch date. */
  windowStart: number;
  windowEnd: number;
};

/** Stable address key: several boxes at one building/door are one courier stop (spec §7.8). */
export const addressKey = (a: { street: string; houseNumber: string; lat: number; lng: number }) =>
  [
    a.street.trim().toLowerCase().replace(/\s+/g, ' '),
    a.houseNumber.trim().toLowerCase(),
    a.lat.toFixed(4),
    a.lng.toFixed(4),
  ].join('|');

/**
 * Stop order by cheapest insertion (index 0 of the matrix is the kitchen; stop i is index
 * i + 1). Each step inserts the stop whose best insertion adds the least travel time,
 * which avoids the zig-zags of plain nearest-neighbour. Ties keep the input order.
 */
export const cheapestInsertion = (count: number, matrix: TTravelMatrix): number[] => {
  const t = (from: number, to: number) => matrix.minutes[from]![to]!;
  const tour: number[] = [];
  const remaining = new Set(Array.from({ length: count }, (_, i) => i));
  while (remaining.size > 0) {
    let best: { stop: number; at: number; cost: number } | null = null;
    for (const stop of remaining) {
      for (let at = 0; at <= tour.length; at += 1) {
        const prev = at === 0 ? 0 : tour[at - 1]! + 1;
        const next = at === tour.length ? null : tour[at]! + 1;
        const cost = t(prev, stop + 1) + (next === null ? 0 : t(stop + 1, next) - t(prev, next));
        if (!best || cost < best.cost - 1e-9) best = { stop, at, cost };
      }
    }
    tour.splice(best!.at, 0, best!.stop);
    remaining.delete(best!.stop);
  }
  return tour;
};

export type TEta = { key: string; etaMinute: number; breach: boolean };

/** Where and when a simulation starts: matrix index (0 = kitchen) and local minute. */
export type TStart = {
  index: number;
  minute: number;
  /** The first arrival is not before this minute (the courier is still on the way now). */
  notBefore?: number;
};

export type TSimulation = {
  etas: TEta[];
  distanceKm: number;
  /** Minutes after the window ends, summed over stops. */
  lateMinutes: number;
  /** Local minute when the last stop is done. */
  endMinute: number;
};

/** One minute late weighs as much as this many minutes of driving or waiting. */
export const LATE_WEIGHT = 20;

/**
 * Arrival per stop in the given order from a start point and time. The courier waits when
 * early (arrival = window start) and a stop is a breach when the arrival is after its window.
 */
export const simulate = (
  stops: readonly TStopInput[],
  order: readonly number[],
  matrix: TTravelMatrix,
  start: TStart,
): TSimulation => {
  let clock = start.minute;
  let at = start.index;
  let distanceKm = 0;
  let lateMinutes = 0;
  const etas: TEta[] = [];
  for (const [n, i] of order.entries()) {
    clock += matrix.minutes[at]![i + 1]!;
    distanceKm += matrix.km[at]![i + 1]!;
    if (n === 0 && start.notBefore !== undefined) clock = Math.max(clock, start.notBefore);
    const stop = stops[i]!;
    const arrival = Math.max(clock, stop.windowStart);
    lateMinutes += Math.max(0, arrival - stop.windowEnd);
    etas.push({ key: stop.key, etaMinute: Math.round(arrival), breach: arrival > stop.windowEnd });
    clock = arrival + SERVICE_MINUTES;
    at = i + 1;
  }
  return { etas, distanceKm, lateMinutes, endMinute: clock };
};

/** Planned departure: leave the kitchen so the first stop is reached at its window start. */
const plannedStart = (
  stops: readonly TStopInput[],
  order: readonly number[],
  matrix: TTravelMatrix,
): TStart => ({
  index: 0,
  minute: order.length ? stops[order[0]!]!.windowStart - matrix.minutes[0]![order[0]! + 1]! : 0,
});

/**
 * Estimated arrival per stop in the given order. Departure is planned so the first stop is
 * reached at the start of its window; the courier waits when early and the stop is flagged
 * when the estimate falls after its window end.
 */
export const estimateArrivals = (
  stops: readonly TStopInput[],
  order: readonly number[],
  matrix: TTravelMatrix,
): { departureMinute: number; etas: TEta[]; distanceKm: number } => {
  if (order.length === 0) return { departureMinute: 0, etas: [], distanceKm: 0 };
  const start = plannedStart(stops, order, matrix);
  const r = simulate(stops, order, matrix, start);
  return { departureMinute: Math.round(start.minute), etas: r.etas, distanceKm: r.distanceKm };
};

/**
 * Time-window-aware stop order (ADR 015). Cost of an order = minutes from departure until the
 * last stop is done (driving, service and waiting) + LATE_WEIGHT × minutes late. Built by
 * cheapest insertion under that cost, then improved by moving single stops while it helps.
 * Without `start` the departure is planned (first stop at its window start); with `start`
 * the remaining stops are ordered from the courier's current position and time.
 */
export const orderStops = (
  stops: readonly TStopInput[],
  matrix: TTravelMatrix,
  start?: TStart,
): number[] => {
  const cost = (order: readonly number[]) => {
    if (order.length === 0) return 0;
    const from = start ?? plannedStart(stops, order, matrix);
    const r = simulate(stops, order, matrix, from);
    return r.endMinute - from.minute + LATE_WEIGHT * r.lateMinutes;
  };
  const tour: number[] = [];
  const remaining = Array.from({ length: stops.length }, (_, i) => i);
  while (remaining.length > 0) {
    let best: { stop: number; at: number; cost: number } | null = null;
    for (const stop of remaining) {
      for (let at = 0; at <= tour.length; at += 1) {
        const c = cost([...tour.slice(0, at), stop, ...tour.slice(at)]);
        if (!best || c < best.cost - 1e-9) best = { stop, at, cost: c };
      }
    }
    tour.splice(best!.at, 0, best!.stop);
    remaining.splice(remaining.indexOf(best!.stop), 1);
  }
  // Relocation: move one stop elsewhere while the cost drops (bounded passes).
  let current = cost(tour);
  for (let pass = 0; pass < stops.length; pass += 1) {
    let improved = false;
    for (let from = 0; from < tour.length; from += 1) {
      for (let to = 0; to < tour.length; to += 1) {
        if (from === to) continue;
        const next = [...tour];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved!);
        const c = cost(next);
        if (c < current - 1e-9) {
          tour.splice(0, tour.length, ...next);
          current = c;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return tour;
};

/**
 * Live estimate (ADR 015): customer-facing range around an ETA. Wider with more stops before
 * and with an estimated (not road-network) travel source; never before the window opens.
 */
export const etaRange = (
  etaMinute: number,
  stopsBefore: number,
  windowStart: number,
  roadNetwork: boolean,
) => {
  const margin = Math.min(30, (roadNetwork ? 10 : 15) + 3 * stopsBefore);
  const round5 = (m: number) => Math.round(m / 5) * 5;
  return {
    from: Math.max(windowStart, round5(etaMinute - margin)),
    to: Math.max(windowStart + 15, round5(etaMinute + margin)),
  };
};

/** Within the accepted window (local minutes of the dispatch date, end inclusive). */
export const isOnTime = (minuteOfDispatchDay: number, windowStart: number, windowEnd: number) =>
  minuteOfDispatchDay >= windowStart && minuteOfDispatchDay <= windowEnd;
