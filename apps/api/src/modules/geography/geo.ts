/** GeoJSON (WGS84, [lng, lat]) helpers for delivery-zone checks (ADR 005). */

export type TPosition = [number, number];
export type TPolygon = { type: 'Polygon'; coordinates: TPosition[][] };
export type TMultiPolygon = { type: 'MultiPolygon'; coordinates: TPosition[][][] };
export type TZoneGeometry = TPolygon | TMultiPolygon;
export type TBoundingBox = { minLat: number; maxLat: number; minLng: number; maxLng: number };

const KM_PER_DEGREE_LAT = 111.32;
const CIRCLE_POINTS = 72;

/**
 * A circle as a closed GeoJSON ring (GeoJSON has no circles). `innerKm` cuts a hole, so the
 * outer zone of a city is a ring around the inner one.
 */
export const circleZone = (
  center: { lat: number; lng: number },
  radiusKm: number,
  innerKm = 0,
): TPolygon => {
  const ring = (km: number): TPosition[] => {
    const lat = km / KM_PER_DEGREE_LAT;
    const lng = lat / Math.cos((center.lat * Math.PI) / 180);
    const points = Array.from({ length: CIRCLE_POINTS }, (_, i): TPosition => {
      const angle = (2 * Math.PI * i) / CIRCLE_POINTS;
      return [
        Number((center.lng + lng * Math.cos(angle)).toFixed(6)),
        Number((center.lat + lat * Math.sin(angle)).toFixed(6)),
      ];
    });
    return [...points, points[0]!];
  };
  return {
    type: 'Polygon',
    coordinates: innerKm > 0 ? [ring(radiusKm), ring(innerKm)] : [ring(radiusKm)],
  };
};

const isPosition = (p: unknown): p is TPosition =>
  Array.isArray(p) &&
  p.length >= 2 &&
  typeof p[0] === 'number' &&
  typeof p[1] === 'number' &&
  p[0] >= -180 &&
  p[0] <= 180 &&
  p[1] >= -90 &&
  p[1] <= 90;

const isRing = (ring: unknown): ring is TPosition[] => {
  if (!Array.isArray(ring) || ring.length < 4 || !ring.every(isPosition)) return false;
  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  return first[0] === last[0] && first[1] === last[1];
};

const isPolygonCoords = (c: unknown): c is TPosition[][] =>
  Array.isArray(c) && c.length >= 1 && c.every(isRing);

/** Validates a GeoJSON Polygon/MultiPolygon with closed rings of ≥4 positions. */
export const parseZoneGeometry = (value: unknown): TZoneGeometry => {
  const g = value as { type?: unknown; coordinates?: unknown } | null;
  if (g?.type === 'Polygon' && isPolygonCoords(g.coordinates)) return g as TPolygon;
  if (
    g?.type === 'MultiPolygon' &&
    Array.isArray(g.coordinates) &&
    g.coordinates.length >= 1 &&
    g.coordinates.every(isPolygonCoords)
  ) {
    return g as TMultiPolygon;
  }
  throw new Error(
    'Invalid zone geometry: expected a GeoJSON Polygon or MultiPolygon with closed rings.',
  );
};

/** Ray casting. Points exactly on an edge may fall either way; zones should overlap slightly. */
const inRing = (lng: number, lat: number, ring: TPosition[]): boolean => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

const inPolygon = (lng: number, lat: number, polygon: TPosition[][]): boolean => {
  const [outer, ...holes] = polygon;
  if (!outer || !inRing(lng, lat, outer)) return false;
  return !holes.some((hole) => inRing(lng, lat, hole));
};

export const containsPoint = (geometry: TZoneGeometry, lat: number, lng: number): boolean =>
  geometry.type === 'Polygon'
    ? inPolygon(lng, lat, geometry.coordinates)
    : geometry.coordinates.some((polygon) => inPolygon(lng, lat, polygon));

export const boundingBox = (geometry: TZoneGeometry): TBoundingBox => {
  const positions =
    geometry.type === 'Polygon' ? geometry.coordinates.flat() : geometry.coordinates.flat(2);
  const lngs = positions.map((p) => p[0]);
  const lats = positions.map((p) => p[1]);
  return {
    minLat: Math.min(...lats),
    maxLat: Math.max(...lats),
    minLng: Math.min(...lngs),
    maxLng: Math.max(...lngs),
  };
};
