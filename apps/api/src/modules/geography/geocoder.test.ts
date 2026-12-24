import { describe, expect, it } from 'vitest';
import { NominatimGeocoder, toLatin } from './geocoder.js';

const AREA = { minLat: 43.92, maxLat: 44.11, minLng: 20.78, maxLng: 21.05 };
const row = (road: string | undefined, extra: Record<string, string> = {}) => ({
  lat: '44.0103',
  lon: '20.9156',
  address: { ...(road ? { road } : {}), ...extra },
});
const geocoder = (rows: unknown, status = 200) => {
  const urls: string[] = [];
  const fetchImpl = (async (url: string) => {
    urls.push(url);
    return new Response(JSON.stringify(rows), { status });
  }) as unknown as typeof fetch;
  return { urls, search: new NominatimGeocoder('http://maps/', fetchImpl, 0) };
};

describe('address search', () => {
  it('stays inside the city area and returns Latin text', async () => {
    const { urls, search } = geocoder([
      row('Краља Петра', { house_number: '10а', quarter: 'Пивара', postcode: '34114' }),
    ]);
    const found = await search.search('Kralja Petra 10a', 'Kragujevac', AREA);
    expect(found).toEqual([
      {
        street: 'Kralja Petra',
        houseNumber: '10a',
        postalCode: '34114',
        district: 'Pivara',
        lat: 44.0103,
        lng: 20.9156,
      },
    ]);
    const params = new URL(urls[0]!).searchParams;
    expect(params.get('q')).toBe('Kralja Petra 10a, Kragujevac');
    expect(params.get('viewbox')).toBe('20.78,44.11,21.05,43.92');
    expect(params.get('bounded')).toBe('1');
  });

  it('joins pieces of one street, skips places without a street and remembers answers', async () => {
    const { urls, search } = geocoder([row('Save'), row('Save'), row(undefined)]);
    expect(await search.search('Save', 'Kragujevac', AREA)).toHaveLength(1);
    expect(await search.search('SAVE', 'Kragujevac', AREA)).toHaveLength(1);
    expect(urls).toHaveLength(1);
  });

  it('reports a failing server and works again on the next search', async () => {
    let status = 503;
    const fetchImpl = (async () => new Response('[]', { status })) as unknown as typeof fetch;
    const search = new NominatimGeocoder('http://maps', fetchImpl, 0);
    await expect(search.search('a', 'Kragujevac', AREA)).rejects.toThrow('503');
    status = 200;
    expect(await search.search('a', 'Kragujevac', AREA)).toEqual([]);
  });

  it('transliterates letters written with two Latin ones', () => {
    expect(toLatin('Љубе Џонића, Његошева')).toBe('Ljube Džonića, Njegoševa');
  });
});
