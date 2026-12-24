import { randomUUID } from 'node:crypto';
import { houseNumber, streetKey, toLatin } from '../../src/modules/geography/address-text.js';

export type TPoint = { lat: number; lng: number };
export type TMapElement = {
  type: string;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string | undefined>;
};

/** Pieces of one street are closer than this; the same name farther away is another street. */
const SAME_STREET_KM = 1.5;

export const distanceKm = (a: TPoint, b: TPoint) => {
  const y = (a.lat - b.lat) * 111.32;
  const x = (a.lng - b.lng) * 111.32 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(x, y);
};

const pointOf = (e: TMapElement): TPoint | null => {
  const lat = e.lat ?? e.center?.lat;
  const lng = e.lon ?? e.center?.lon;
  return lat === undefined || lng === undefined ? null : { lat, lng };
};

const nearest = <T extends TPoint>(items: readonly T[], to: TPoint) =>
  items.reduce<T | null>(
    (best, item) => (!best || distanceKm(item, to) < distanceKm(best, to) ? item : best),
    null,
  );

type TPiece = TPoint & { number: string | null };

/** Joins pieces that touch, directly or through others. */
const clusters = (pieces: readonly TPiece[]) => {
  const left = new Set(pieces);
  const groups: TPiece[][] = [];
  for (const first of pieces) {
    if (!left.delete(first)) continue;
    const group = [first];
    for (const piece of group)
      for (const other of left)
        if (distanceKm(piece, other) <= SAME_STREET_KM) {
          left.delete(other);
          group.push(other);
        }
    groups.push(group);
  }
  return groups;
};

/** Streets with their house numbers from OpenStreetMap elements. */
export const groupAddresses = (elements: readonly TMapElement[], cityId: string) => {
  const places: (TPoint & { name: string })[] = [];
  const byName = new Map<string, TPiece[]>();
  for (const element of elements) {
    const tags = element.tags ?? {};
    const point = pointOf(element);
    if (!point) continue;
    if (tags.place && tags.name) places.push({ ...point, name: toLatin(tags.name) });
    const isHouse = !!tags['addr:housenumber'] && !!tags['addr:street'];
    const raw = isHouse ? tags['addr:street'] : tags.highway ? tags.name : undefined;
    if (!raw) continue;
    const name = toLatin(raw).replace(/\s+/g, ' ').trim().slice(0, 160);
    const pieces = byName.get(name) ?? [];
    pieces.push({ ...point, number: isHouse ? houseNumber(tags['addr:housenumber']!) : null });
    byName.set(name, pieces);
  }

  const streets = [];
  const houses = [];
  for (const [name, pieces] of byName) {
    const groups = clusters(pieces);
    for (const group of groups) {
      const middle = {
        lat: group.reduce((sum, p) => sum + p.lat, 0) / group.length,
        lng: group.reduce((sum, p) => sum + p.lng, 0) / group.length,
      };
      const point = nearest(group, middle)!;
      const id = randomUUID();
      streets.push({
        id,
        cityId,
        name,
        searchKey: streetKey(name).slice(0, 255),
        // Only where the name alone does not tell which street it is.
        district: groups.length > 1 ? (nearest(places, point)?.name ?? null) : null,
        lat: point.lat,
        lng: point.lng,
      });
      const numbers = new Map(group.flatMap((p) => (p.number ? [[p.number, p] as const] : [])));
      for (const [number, p] of numbers)
        houses.push({
          streetId: id,
          number,
          sortNumber: Number.parseInt(number, 10) || 0,
          lat: p.lat,
          lng: p.lng,
        });
    }
  }
  return { streets, houses };
};
