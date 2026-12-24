import { describe, expect, it } from 'vitest';
import {
  boundingBox,
  circleZone,
  containsPoint,
  parseZoneGeometry,
  type TZoneGeometry,
} from './geo.js';

const square: TZoneGeometry = {
  type: 'Polygon',
  coordinates: [
    [
      [20, 44],
      [21, 44],
      [21, 45],
      [20, 45],
      [20, 44],
    ],
    // hole
    [
      [20.4, 44.4],
      [20.6, 44.4],
      [20.6, 44.6],
      [20.4, 44.6],
      [20.4, 44.4],
    ],
  ],
};

describe('containsPoint', () => {
  it('detects points inside, outside and inside holes', () => {
    expect(containsPoint(square, 44.2, 20.2)).toBe(true);
    expect(containsPoint(square, 45.5, 20.5)).toBe(false);
    expect(containsPoint(square, 44.5, 20.5)).toBe(false); // in the hole
  });

  it('handles concave polygons', () => {
    const lShape: TZoneGeometry = {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [2, 0],
          [2, 1],
          [1, 1],
          [1, 2],
          [0, 2],
          [0, 0],
        ],
      ],
    };
    expect(containsPoint(lShape, 0.5, 0.5)).toBe(true);
    expect(containsPoint(lShape, 1.5, 1.5)).toBe(false);
  });

  it('supports MultiPolygon', () => {
    const multi: TZoneGeometry = {
      type: 'MultiPolygon',
      coordinates: [
        square.coordinates.slice(0, 1),
        [
          [
            [30, 40],
            [31, 40],
            [31, 41],
            [30, 41],
            [30, 40],
          ],
        ],
      ],
    };
    expect(containsPoint(multi, 40.5, 30.5)).toBe(true);
    expect(containsPoint(multi, 44.5, 20.5)).toBe(true); // hole not included here
  });
});

describe('parseZoneGeometry', () => {
  it('rejects open rings, bad coordinates and other types', () => {
    expect(() =>
      parseZoneGeometry({
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
        ],
      }),
    ).toThrow();
    expect(() =>
      parseZoneGeometry({
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [200, 1],
            [0, 0],
          ],
        ],
      }),
    ).toThrow();
    expect(() => parseZoneGeometry({ type: 'Point', coordinates: [0, 0] })).toThrow();
    expect(parseZoneGeometry(square).type).toBe('Polygon');
  });
});

describe('boundingBox', () => {
  it('spans every ring', () => {
    expect(boundingBox(square)).toEqual({ minLat: 44, maxLat: 45, minLng: 20, maxLng: 21 });
  });
});

describe('circleZone', () => {
  const center = { lat: 44.0128, lng: 20.9114 };
  /** The point `km` east of the center. */
  const east = (km: number) =>
    [center.lat, center.lng + km / (111.32 * Math.cos((center.lat * Math.PI) / 180))] as const;

  it('covers the radius and nothing beyond it', () => {
    const circle = parseZoneGeometry(circleZone(center, 5));
    expect(containsPoint(circle, center.lat, center.lng)).toBe(true);
    expect(containsPoint(circle, ...east(4.9))).toBe(true);
    expect(containsPoint(circle, ...east(5.1))).toBe(false);
  });

  it('leaves the inner circle to the other zone', () => {
    const ring = parseZoneGeometry(circleZone(center, 10, 5));
    expect(containsPoint(ring, ...east(4.9))).toBe(false);
    expect(containsPoint(ring, ...east(5.1))).toBe(true);
    expect(containsPoint(ring, ...east(9.9))).toBe(true);
    expect(containsPoint(ring, ...east(10.1))).toBe(false);
  });
});
