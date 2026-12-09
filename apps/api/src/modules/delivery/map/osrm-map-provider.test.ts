import { describe, expect, it } from 'vitest';
import { FallbackMapProvider, OsrmMapProvider } from './osrm-map-provider.js';

const points = [
  { lat: 44.0128, lng: 20.9114 },
  { lat: 44.0218, lng: 20.9214 },
];
const respond = (status: number, body: unknown) =>
  (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('OSRM map provider', () => {
  it('calls the table service with lng,lat pairs and converts seconds and metres', async () => {
    let called = '';
    const fetchImpl = (async (url: string) => {
      called = url;
      return new Response(
        JSON.stringify({
          code: 'Ok',
          durations: [
            [0, 300],
            [330, 0],
          ],
          distances: [
            [0, 2100],
            [2300, 0],
          ],
        }),
      );
    }) as unknown as typeof fetch;
    const m = await new OsrmMapProvider('http://osrm:5000/', fetchImpl).matrix(points);
    expect(called).toBe(
      'http://osrm:5000/table/v1/driving/20.911400,44.012800;20.921400,44.021800?annotations=duration,distance',
    );
    expect(m.minutes[0]![1]).toBe(5);
    expect(m.km[1]![0]).toBeCloseTo(2.3);
    expect(m).toMatchObject({ source: 'osrm', roadNetwork: true });
  });

  it('refuses errors and unroutable points', async () => {
    await expect(
      new OsrmMapProvider('http://osrm', respond(200, { code: 'InvalidQuery' })).matrix(points),
    ).rejects.toThrow('InvalidQuery');
    await expect(
      new OsrmMapProvider(
        'http://osrm',
        respond(200, {
          code: 'Ok',
          durations: [
            [0, null],
            [1, 0],
          ],
          distances: [
            [0, 1],
            [1, 0],
          ],
        }),
      ).matrix(points),
    ).rejects.toThrow('not routable');
    await expect(
      new OsrmMapProvider('http://osrm', respond(503, {})).matrix(points),
    ).rejects.toThrow('503');
  });

  it('falls back to the labelled estimate when OSRM is down', async () => {
    const m = await new FallbackMapProvider(
      new OsrmMapProvider('http://osrm', respond(503, {})),
    ).matrix(points);
    expect(m.source).toBe('development-haversine (osrm nedostupan)');
    expect(m.roadNetwork).toBe(false);
    expect(m.minutes[0]![1]).toBeGreaterThan(0);
  });

  it('draws the street line from the route service, or straight lines labelled as such', async () => {
    let called = '';
    const fetchImpl = (async (url: string) => {
      called = url;
      return new Response(
        JSON.stringify({
          code: 'Ok',
          routes: [
            {
              geometry: {
                coordinates: [
                  [20.9114, 44.0128],
                  [20.915, 44.017],
                  [20.9214, 44.0218],
                ],
              },
            },
          ],
        }),
      );
    }) as unknown as typeof fetch;
    const line = await new OsrmMapProvider('http://osrm:5000', fetchImpl).path(points);
    expect(called).toBe(
      'http://osrm:5000/route/v1/driving/20.911400,44.012800;20.921400,44.021800?overview=full&geometries=geojson',
    );
    expect(line).toMatchObject({ source: 'osrm', roadNetwork: true });
    expect(line.points[1]).toEqual({ lat: 44.017, lng: 20.915 });
    const fallback = await new FallbackMapProvider(
      new OsrmMapProvider('http://osrm:5000', respond(503, {})),
    ).path(points);
    expect(fallback).toMatchObject({ roadNetwork: false, points });
    expect(fallback.source).toContain('osrm nedostupan');
  });
});
