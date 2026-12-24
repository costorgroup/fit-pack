import type { TBoundingBox } from './geo.js';

export type TFoundAddress = {
  street: string;
  houseNumber: string | null;
  postalCode: string | null;
  /** Part of the city, to tell two streets of the same name apart. */
  district: string | null;
  lat: number;
  lng: number;
};

const TIMEOUT_MS = 5_000;
const CACHE_SIZE = 500;
const CACHE_MS = 24 * 60 * 60_000;
/** Most searches allowed to wait for their turn; more are refused at once. */
const MAX_WAITING = 10;

const LATIN: Record<string, string> = {
  ...Object.fromEntries(
    [...'абвгдђежзијклмнопрстћуфхцчш'].map((c, i) => [c, [...'abvgdđežzijklmnoprstćufhcčš'][i]!]),
  ),
  љ: 'lj',
  њ: 'nj',
  џ: 'dž',
};

/** Map data is partly in Cyrillic; the apps are in Latin. */
export const toLatin = (text: string): string =>
  [...text]
    .map((char) => {
      const latin = LATIN[char.toLowerCase()];
      if (!latin) return char;
      return char === char.toLowerCase() ? latin : latin[0]!.toUpperCase() + latin.slice(1);
    })
    .join('');

type TNominatimResult = {
  lat: string;
  lon: string;
  address?: Record<string, string | undefined>;
};

/**
 * Address search on a Nominatim server (ADR 046). One request at a time with a pause between
 * them, and answers are remembered: the public server allows one request per second.
 */
export class NominatimGeocoder {
  private readonly cache = new Map<string, { at: number; found: TFoundAddress[] }>();
  private queue: Promise<unknown> = Promise.resolve();
  private waiting = 0;

  constructor(
    private readonly baseUrl: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly pauseMs = 1_000,
  ) {}

  async search(query: string, cityName: string, area: TBoundingBox): Promise<TFoundAddress[]> {
    const key = `${cityName}|${query.toLowerCase()}`;
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.at < CACHE_MS) return cached.found;
    if (this.waiting >= MAX_WAITING) throw new Error('Address search is busy.');

    this.waiting += 1;
    const answer = this.queue.then(() => this.request(query, cityName, area));
    this.queue = answer
      .catch(() => undefined)
      .then(() => new Promise((resolve) => setTimeout(resolve, this.pauseMs)));
    try {
      const found = await answer;
      if (this.cache.size >= CACHE_SIZE) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, { at: Date.now(), found });
      return found;
    } finally {
      this.waiting -= 1;
    }
  }

  private async request(
    query: string,
    cityName: string,
    area: TBoundingBox,
  ): Promise<TFoundAddress[]> {
    const params = new URLSearchParams({
      q: `${query}, ${cityName}`,
      format: 'jsonv2',
      addressdetails: '1',
      limit: '10',
      countrycodes: 'rs',
      'accept-language': 'sr-Latn',
      viewbox: [area.minLng, area.maxLat, area.maxLng, area.minLat].join(','),
      bounded: '1',
    });
    const response = await this.fetchImpl(
      `${this.baseUrl.replace(/\/+$/, '')}/search?${params.toString()}`,
      {
        headers: { 'User-Agent': 'address-search/1.0' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    );
    if (!response.ok) throw new Error(`Address search answered ${response.status}`);
    const rows = (await response.json()) as TNominatimResult[];
    const unique = new Map<string, TFoundAddress>();
    for (const row of rows) {
      const a = row.address ?? {};
      if (!a.road) continue;
      const district = a.suburb ?? a.quarter ?? a.neighbourhood ?? a.village;
      const found: TFoundAddress = {
        street: toLatin(a.road),
        houseNumber: a.house_number ? toLatin(a.house_number) : null,
        postalCode: a.postcode ?? null,
        district: district ? toLatin(district) : null,
        lat: Number(row.lat),
        lng: Number(row.lon),
      };
      // A long street comes back in several pieces.
      const id = [found.street, found.houseNumber, found.district].join('|');
      if (!unique.has(id)) unique.set(id, found);
    }
    return [...unique.values()].slice(0, 5);
  }
}
