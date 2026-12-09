import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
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
