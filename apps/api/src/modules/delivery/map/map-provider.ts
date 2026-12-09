export type TPoint = { lat: number; lng: number };

/** Travel matrix: kilometres and minutes from point i to point j. */
export type TTravelMatrix = {
  km: number[][];
  minutes: number[][];
  /** Source actually used (a fallback names itself); defaults to the provider name. */
  source?: string;
  /** True when times come from a road network rather than a straight-line estimate. */
  roadNetwork?: boolean;
};

/** A drawable line through points in order (ADR 027 map). */
export type TPath = {
  points: TPoint[];
  source: string;
  /** True when the line follows streets; false = straight lines between stops. */
  roadNetwork: boolean;
};

/**
 * Map/routing port (spec §11.4: replaceable adapter). A real provider (OSRM, Google, Mapbox…)
 * returns road distances and drive times; the development adapter estimates them.
 */
export interface IMapProvider {
  /** Stored on routes so every estimate names its source. */
  readonly name: string;
  matrix(points: readonly TPoint[]): Promise<TTravelMatrix>;
  /** Line to draw for visiting `points` in this order. */
  path(points: readonly TPoint[]): Promise<TPath>;
}

export const MAP_PROVIDER = Symbol('MAP_PROVIDER');

const EARTH_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

export const haversineKm = (a: TPoint, b: TPoint) => {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
};

/**
 * DEVELOPMENT adapter — not a routing service. Straight-line distance × 1.35 (typical urban
 * detour) at 25 km/h average city speed. Good enough to order stops and flag obviously
 * impossible windows in a pilot; replace with a provider-backed matrix before relying on ETAs.
 */
export class DevelopmentMapProvider implements IMapProvider {
  readonly name = 'development-haversine';
  static readonly ROAD_FACTOR = 1.35;
  static readonly SPEED_KMH = 25;

  async matrix(points: readonly TPoint[]): Promise<TTravelMatrix> {
    const km = points.map((a) =>
      points.map((b) => haversineKm(a, b) * DevelopmentMapProvider.ROAD_FACTOR),
    );
    const minutes = km.map((row) => row.map((d) => (d / DevelopmentMapProvider.SPEED_KMH) * 60));
    return { km, minutes, source: this.name, roadNetwork: false };
  }

  /** No street data: straight lines between the stops, labelled as such. */
  async path(points: readonly TPoint[]): Promise<TPath> {
    return { points: [...points], source: this.name, roadNetwork: false };
  }
}
