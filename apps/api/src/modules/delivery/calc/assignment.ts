import type { TTravelMatrix } from '../map/map-provider.js';
import { cheapestInsertion, orderStops, simulate, type TStopInput } from './routing.js';

/**
 * Splitting one wave of stops between several drivers (ADR 027): "as little driving as possible
 * for as many customers as possible". Cluster first (stops near each other go to the same
 * driver), then improve by moving single stops between drivers while the total time of all
 * routes drops, then order each route with the window-aware `orderStops`.
 *
 * Matrix index 0 is the kitchen; stop i is index i + 1 (as everywhere in routing).
 */

/** Travel time between two stops, averaged over both directions (one-way streets). */
const between = (m: TTravelMatrix, a: number, b: number) =>
  (m.minutes[a + 1]![b + 1]! + m.minutes[b + 1]![a + 1]!) / 2;

/** Sub-matrix for a subset of stops (kitchen stays index 0). */
export const subMatrix = (m: TTravelMatrix, subset: readonly number[]): TTravelMatrix => {
  const idx = [0, ...subset.map((i) => i + 1)];
  return {
    ...m,
    minutes: idx.map((r) => idx.map((c) => m.minutes[r]![c]!)),
    km: idx.map((r) => idx.map((c) => m.km[r]![c]!)),
  };
};

/**
 * Minutes from departure until the last stop of a route is done (+ lateness weight), with a
 * quick order (cheapest insertion). Used to compare splits; the final order is `orderStops`.
 */
export const routeCost = (
  stops: readonly TStopInput[],
  subset: readonly number[],
  m: TTravelMatrix,
  lateWeight = 20,
): number => {
  if (subset.length === 0) return 0;
  const sub = subMatrix(m, subset);
  const own = subset.map((i) => stops[i]!);
  const order = cheapestInsertion(own.length, sub);
  const first = own[order[0]!]!;
  const startMinute = first.windowStart - sub.minutes[0]![order[0]! + 1]!;
  const r = simulate(own, order, sub, { index: 0, minute: startMinute });
  return r.endMinute - startMinute + lateWeight * r.lateMinutes;
};

/** Stops grouped around `seeds` (stop indices), nearest first, at most `cap` per group. */
const assign = (n: number, seeds: readonly number[], m: TTravelMatrix, cap: number): number[][] => {
  const groups: number[][] = seeds.map(() => []);
  // Stops with the clearest preference go first ("regret"), so a full group does not push
  // an obviously local stop to the other side of town.
  const prefs = Array.from({ length: n }, (_, i) => {
    const d = seeds.map((s) => (s === i ? -1 : between(m, i, s)));
    const sorted = [...d].sort((a, b) => a - b);
    return { i, d, regret: (sorted[1] ?? sorted[0]!) - sorted[0]! };
  }).sort((a, b) => b.regret - a.regret || a.i - b.i);
  for (const p of prefs) {
    const choice = p.d
      .map((dist, g) => ({ g, dist }))
      .filter(({ g }) => groups[g]!.length < cap)
      .sort((a, b) => a.dist - b.dist || a.g - b.g)[0]!;
    groups[choice.g]!.push(p.i);
  }
  return groups;
};

/** The stop of a group closest to all others (its medoid). */
const medoid = (group: readonly number[], m: TTravelMatrix) =>
  group.reduce(
    (best, i) => {
      const sum = group.reduce((acc, j) => acc + (i === j ? 0 : between(m, i, j)), 0);
      return sum < best.sum ? { i, sum } : best;
    },
    { i: group[0]!, sum: Number.POSITIVE_INFINITY },
  ).i;

/**
 * Splits `stops` into `routeCount` routes (fewer when there are fewer stops), each with at most
 * `maxStops` stops, and orders each route. Returns stop indices per route, in visiting order.
 */
export const splitBetweenDrivers = (
  stops: readonly TStopInput[],
  m: TTravelMatrix,
  routeCount: number,
  maxStops: number,
): number[][] => {
  const n = stops.length;
  if (n === 0) return [];
  const k = Math.min(n, Math.max(routeCount, Math.ceil(n / maxStops), 1));
  let groups: number[][];
  if (k === 1) {
    groups = [Array.from({ length: n }, (_, i) => i)];
  } else {
    // Seeds far apart: the stop farthest from the kitchen, then each next stop farthest from
    // the seeds chosen so far (each driver starts from a different part of town).
    const seeds = [
      Array.from({ length: n }, (_, i) => i).sort(
        (a, b) => m.minutes[0]![b + 1]! - m.minutes[0]![a + 1]! || a - b,
      )[0]!,
    ];
    while (seeds.length < k) {
      let best = { i: -1, d: -1 };
      for (let i = 0; i < n; i += 1) {
        if (seeds.includes(i)) continue;
        const d = Math.min(...seeds.map((s) => between(m, i, s)));
        if (d > best.d) best = { i, d };
      }
      seeds.push(best.i);
    }
    groups = assign(n, seeds, m, maxStops);
    // A few rounds of "move each seed to the middle of its group, regroup".
    let centers = seeds;
    for (let round = 0; round < 10; round += 1) {
      centers = groups.map((g, i) => (g.length ? medoid(g, m) : centers[i]!));
      const regrouped = assign(n, centers, m, maxStops);
      const same = regrouped.every(
        (g, i) => [...g].sort().join() === [...groups[i]!].sort().join(),
      );
      groups = regrouped;
      if (same) break;
    }
    // Local search: move one stop to another route while the total time of all routes drops.
    const costs = groups.map((g) => routeCost(stops, g, m));
    for (let pass = 0; pass < 6; pass += 1) {
      let improved = false;
      for (let from = 0; from < groups.length; from += 1) {
        for (const stop of [...groups[from]!]) {
          if (groups[from]!.length === 1) continue;
          const without = groups[from]!.filter((s) => s !== stop);
          const fromCost = routeCost(stops, without, m);
          for (let to = 0; to < groups.length; to += 1) {
            if (to === from || groups[to]!.length >= maxStops) continue;
            const withStop = [...groups[to]!, stop];
            const toCost = routeCost(stops, withStop, m);
            const delta = fromCost + toCost - costs[from]! - costs[to]!;
            if (delta < -1e-6) {
              groups[from] = without;
              groups[to] = withStop;
              costs[from] = fromCost;
              costs[to] = toCost;
              improved = true;
              break;
            }
          }
        }
      }
      if (!improved) break;
    }
  }
  return groups
    .filter((g) => g.length > 0)
    .map((g) => {
      const own = g.map((i) => stops[i]!);
      return orderStops(own, subMatrix(m, g)).map((local) => g[local]!);
    });
};
