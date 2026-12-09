import { Logger } from '@nestjs/common';
import {
  DevelopmentMapProvider,
  type IMapProvider,
  type TPath,
  type TPoint,
  type TTravelMatrix,
} from './map-provider.js';

type TFetch = typeof fetch;
type TOsrmRoute = {
  code: string;
  message?: string;
  routes?: { geometry: { coordinates: [number, number][] } }[];
};
type TOsrmTable = {
  code: string;
  message?: string;
  durations?: (number | null)[][];
  distances?: (number | null)[][];
};

/**
 * OSRM table service (ADR 015) — an open-source routing engine run by the operator on
 * OpenStreetMap data (`osrm-routed` with the Serbia extract). Road distances and drive times
 * without live traffic. `GET {OSRM_URL}/table/v1/driving/{lng,lat;…}?annotations=duration,distance`.
 */
export class OsrmMapProvider implements IMapProvider {
  readonly name = 'osrm';

  constructor(
    private readonly baseUrl: string,
    private readonly fetchImpl: TFetch = fetch,
    private readonly timeoutMs = 5_000,
  ) {}

  async matrix(points: readonly TPoint[]): Promise<TTravelMatrix> {
    if (points.length < 2) {
      return { km: points.map(() => [0]), minutes: points.map(() => [0]), roadNetwork: true };
    }
    const coordinates = points.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
    const url = `${this.baseUrl.replace(/\/$/, '')}/table/v1/driving/${coordinates}?annotations=duration,distance`;
    const res = await this.fetchImpl(url, { signal: AbortSignal.timeout(this.timeoutMs) });
    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
    const body = (await res.json()) as TOsrmTable;
    if (body.code !== 'Ok' || !body.durations || !body.distances) {
      throw new Error(`OSRM ${body.code}: ${body.message ?? 'no table'}`);
    }
    const check = (rows: (number | null)[][]) =>
      rows.map((row) =>
        row.map((v) => {
          if (v === null || !Number.isFinite(v)) throw new Error('OSRM: point not routable');
          return v;
        }),
      );
    return {
      minutes: check(body.durations).map((row) => row.map((s) => s / 60)),
      km: check(body.distances).map((row) => row.map((m) => m / 1000)),
      source: this.name,
      roadNetwork: true,
    };
  }

  /** Street-following line: `GET {OSRM_URL}/route/v1/driving/{…}?overview=full&geometries=geojson`. */
  async path(points: readonly TPoint[]): Promise<TPath> {
    if (points.length < 2) return { points: [...points], source: this.name, roadNetwork: true };
    const coordinates = points.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
    const url = `${this.baseUrl.replace(/\/$/, '')}/route/v1/driving/${coordinates}?overview=full&geometries=geojson`;
    const res = await this.fetchImpl(url, { signal: AbortSignal.timeout(this.timeoutMs) });
    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
    const body = (await res.json()) as TOsrmRoute;
    const line = body.routes?.[0]?.geometry.coordinates;
    if (body.code !== 'Ok' || !line?.length) {
      throw new Error(`OSRM ${body.code}: ${body.message ?? 'no route'}`);
    }
    return {
      points: line.map(([lng, lat]) => ({ lat, lng })),
      source: this.name,
      roadNetwork: true,
    };
  }
}

/**
 * Uses the primary provider and, when it fails, the development estimate — labelled as such
 * on every route that used it, so nobody mistakes an estimate for road times.
 */
export class FallbackMapProvider implements IMapProvider {
  private readonly logger = new Logger('Maps');
  private readonly fallback = new DevelopmentMapProvider();

  constructor(private readonly primary: IMapProvider) {}

  get name() {
    return this.primary.name;
  }

  async matrix(points: readonly TPoint[]): Promise<TTravelMatrix> {
    try {
      return await this.primary.matrix(points);
    } catch (error) {
      this.logger.warn(
        `${this.primary.name} unavailable, using estimate: ${error instanceof Error ? error.message : error}`,
      );
      const m = await this.fallback.matrix(points);
      return { ...m, source: `${this.fallback.name} (${this.primary.name} nedostupan)` };
    }
  }

  async path(points: readonly TPoint[]): Promise<TPath> {
    try {
      return await this.primary.path(points);
    } catch (error) {
      this.logger.warn(
        `${this.primary.name} route unavailable, drawing straight lines: ${error instanceof Error ? error.message : error}`,
      );
      const p = await this.fallback.path(points);
      return { ...p, source: `${this.fallback.name} (${this.primary.name} nedostupan)` };
    }
  }
}
