import { describe, expect, it } from 'vitest';
import { DevelopmentMapProvider, type TPoint } from '../map/map-provider.js';
import { routeCost, splitBetweenDrivers } from './assignment.js';
import { orderStops, type TStopInput } from './routing.js';

const map = new DevelopmentMapProvider();
const KITCHEN: TPoint = { lat: 44.0128, lng: 20.9114 }; // Kragujevac centre
const at = (dLat: number, dLng: number): TPoint => ({
  lat: KITCHEN.lat + dLat,
  lng: KITCHEN.lng + dLng,
});
const window = (n: number): TStopInput[] =>
  Array.from({ length: n }, (_, i) => ({ key: `s${i}`, windowStart: 1080, windowEnd: 1200 }));
const setup = async (points: TPoint[]) => ({
  stops: window(points.length),
  matrix: await map.matrix([KITCHEN, ...points]),
});
const sets = (routes: number[][]) => routes.map((r) => [...r].sort((a, b) => a - b)).sort();

describe('splitting stops between drivers (ADR 027)', () => {
  // Three neighbours north-east and three neighbours south-west, mixed in the input.
  const ne = [at(0.03, 0.03), at(0.031, 0.032), at(0.029, 0.031)];
  const sw = [at(-0.03, -0.03), at(-0.031, -0.029), at(-0.029, -0.032)];
  const mixed = [ne[0]!, sw[0]!, ne[1]!, sw[1]!, ne[2]!, sw[2]!];

  it('gives each of two drivers one group of neighbours', async () => {
    const { stops, matrix } = await setup(mixed);
    const routes = splitBetweenDrivers(stops, matrix, 2, 20);
    expect(sets(routes)).toEqual([
      [0, 2, 4],
      [1, 3, 5],
    ]);
  });

  it('never exceeds the most stops per route, adding routes when needed', async () => {
    const { stops, matrix } = await setup(mixed);
    // One driver but at most 4 stops: two routes, still one per neighbourhood.
    expect(sets(splitBetweenDrivers(stops, matrix, 1, 4))).toEqual([
      [0, 2, 4],
      [1, 3, 5],
    ]);
    const small = splitBetweenDrivers(stops, matrix, 2, 2);
    expect(small).toHaveLength(3);
    expect(small.every((r) => r.length <= 2)).toBe(true);
  });

  it('uses one route for one driver and never more routes than stops', async () => {
    const { stops, matrix } = await setup(mixed);
    expect(splitBetweenDrivers(stops, matrix, 1, 20)).toHaveLength(1);
    expect(splitBetweenDrivers(stops.slice(0, 2), matrix, 5, 20)).toHaveLength(2);
    expect(splitBetweenDrivers([], matrix, 3, 20)).toEqual([]);
  });

  it('drives less in total than cutting one long tour into pieces', async () => {
    // Deterministic pseudo-random town: 24 addresses within ~5 km.
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 0.08 - 0.04;
    const points = Array.from({ length: 24 }, () => at(rnd(), rnd()));
    const { stops, matrix } = await setup(points);
    const split = splitBetweenDrivers(stops, matrix, 3, 10);
    const tour = orderStops(stops, matrix);
    const chunks = [tour.slice(0, 8), tour.slice(8, 16), tour.slice(16)];
    const total = (routes: number[][]) =>
      routes.reduce((sum, r) => sum + routeCost(stops, r, matrix), 0);
    expect(split.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i));
    expect(total(split)).toBeLessThanOrEqual(total(chunks));
  });
});
