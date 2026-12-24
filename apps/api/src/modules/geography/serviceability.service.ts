import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { effectivePriceBook } from '../pricing/price-books.service.js';
import { containsPoint, parseZoneGeometry } from './geo.js';

export type TServiceabilityResult =
  | { serviceable: false }
  | {
      serviceable: true;
      cityId: string;
      serviceAreaId: string;
      deliveryZoneId: string;
      zoneName: string;
    };

@Injectable()
export class ServiceabilityService {
  private readonly logger = new Logger(ServiceabilityService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Extra gross price of one delivery to each zone, from the price book in force ("0.00" = none). */
  async surcharges(cityId: string): Promise<(zoneId: string) => string> {
    const book = await effectivePriceBook(this.prisma, cityId, new Date());
    const rows = book
      ? await this.prisma.zoneSurcharge.findMany({ where: { priceBookId: book.id } })
      : [];
    const amounts = new Map(rows.map((r) => [r.deliveryZoneId, r.amountPerDrop.toFixed(2)]));
    return (zoneId) => amounts.get(zoneId) ?? '0.00';
  }

  /** Outlines of the zones `check` accepts in a city, for the public map. */
  async zones(
    citySlug: string,
  ): Promise<{ geometry: Record<string, unknown>; surcharge: string }[]> {
    const zones = await this.prisma.deliveryZone.findMany({
      where: {
        isActive: true,
        serviceArea: { status: 'ACTIVE', city: { isActive: true, slug: citySlug } },
      },
      include: { serviceArea: { select: { cityId: true } } },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    });
    if (!zones[0]) return [];
    const surchargeOf = await this.surcharges(zones[0].serviceArea.cityId);
    return zones.flatMap((zone) => {
      try {
        parseZoneGeometry(zone.geometry);
        return [
          {
            geometry: zone.geometry as Record<string, unknown>,
            surcharge: surchargeOf(zone.id),
          },
        ];
      } catch (error) {
        this.logger.error(`Delivery zone ${zone.id} has invalid geometry`, String(error));
        return [];
      }
    });
  }

  /** Active zone of an active service area in an active city containing the point. */
  async check(lat: number, lng: number): Promise<TServiceabilityResult> {
    const candidates = await this.prisma.deliveryZone.findMany({
      where: {
        isActive: true,
        minLat: { lte: lat },
        maxLat: { gte: lat },
        minLng: { lte: lng },
        maxLng: { gte: lng },
        serviceArea: { status: 'ACTIVE', city: { isActive: true } },
      },
      include: { serviceArea: true },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    });
    for (const zone of candidates) {
      try {
        if (containsPoint(parseZoneGeometry(zone.geometry), lat, lng)) {
          return {
            serviceable: true,
            cityId: zone.serviceArea.cityId,
            serviceAreaId: zone.serviceAreaId,
            deliveryZoneId: zone.id,
            zoneName: zone.name,
          };
        }
      } catch (error) {
        this.logger.error(`Delivery zone ${zone.id} has invalid geometry`, String(error));
      }
    }
    return { serviceable: false };
  }
}
