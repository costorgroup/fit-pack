import { describe, expect, it } from 'vitest';
import { groupAddresses } from './group.js';

const house = (street: string, number: string, lat: number, lng: number) => ({
  type: 'node',
  lat,
  lon: lng,
  tags: { 'addr:street': street, 'addr:housenumber': number },
});

describe('addresses from the map', () => {
  it('joins pieces of a street and tells apart two of the same name', () => {
    const { streets, houses } = groupAddresses(
      [
        { type: 'way', center: { lat: 44.01, lon: 20.91 }, tags: { highway: 'x', name: 'Прва' } },
        house('Прва', '2', 44.011, 20.911),
        house('Прва', '2 а', 44.012, 20.911),
        house('Прва', '7', 44.09, 20.99),
        house('Друга', '1', 44.01, 20.91),
        { type: 'node', lat: 44.01, lon: 20.91, tags: { place: 'suburb', name: 'Центар' } },
        { type: 'node', lat: 44.09, lon: 20.99, tags: { place: 'village', name: 'Село' } },
        { type: 'way', center: { lat: 44, lon: 20 }, tags: { highway: 'x' } },
      ],
      'city',
    );
    expect(streets.map((s) => [s.name, s.district])).toEqual([
      ['Prva', 'Centar'],
      ['Prva', 'Selo'],
      ['Druga', null],
    ]);
    expect(houses.map((h) => h.number)).toEqual(['2', '2a', '7', '1']);
  });
});
