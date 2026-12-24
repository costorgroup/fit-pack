import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { parseQuery } from './address-text.js';

export type TFoundAddress = {
  street: string;
  houseNumber: string | null;
  district: string | null;
  lat: number;
  lng: number;
};

const LIMIT = 7;
/** Streets looked at for a typed number; the same name exists in several places. */
const STREETS_WITH_NUMBER = 20;

/** Suggests addresses while a customer types, from our own list of the city (ADR 047). */
@Injectable()
export class AddressSearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(citySlug: string, query: string): Promise<TFoundAddress[]> {
    const { words, number } = parseQuery(query);
    if (words.length === 0) return [];
    const matches = await this.prisma.cityStreet.findMany({
      where: {
        city: { slug: citySlug, isActive: true },
        AND: words.map((w) => ({ searchKey: { contains: ` ${w}` } })),
      },
      orderBy: [{ name: 'asc' }, { district: 'asc' }],
    });
    // Names that begin with the typed text come first.
    const start = ` ${words.join(' ')}`;
    const streets = [
      ...matches.filter((s) => s.searchKey.startsWith(start)),
      ...matches.filter((s) => !s.searchKey.startsWith(start)),
    ];
    if (number) {
      const considered = streets.slice(0, STREETS_WITH_NUMBER);
      const rank = new Map(considered.map((s, i) => [s.id, i]));
      const houses = await this.prisma.cityHouseNumber.findMany({
        where: { streetId: { in: [...rank.keys()] }, number: { startsWith: number } },
        include: { street: true },
      });
      houses.sort(
        (a, b) =>
          Number(b.number === number) - Number(a.number === number) ||
          rank.get(a.streetId)! - rank.get(b.streetId)! ||
          a.sortNumber - b.sortNumber ||
          a.number.localeCompare(b.number),
      );
      if (houses.length > 0)
        return houses.slice(0, LIMIT).map((h) => ({
          street: h.street.name,
          houseNumber: h.number,
          district: h.street.district,
          lat: h.lat.toNumber(),
          lng: h.lng.toNumber(),
        }));
    }
    // Pieces of a long road can share both the name and the district.
    const unique = new Map(streets.map((s) => [`${s.name}|${s.district ?? ''}`, s]));
    return [...unique.values()].slice(0, LIMIT).map((s) => ({
      street: s.name,
      houseNumber: null,
      district: s.district,
      lat: s.lat.toNumber(),
      lng: s.lng.toNumber(),
    }));
  }
}
