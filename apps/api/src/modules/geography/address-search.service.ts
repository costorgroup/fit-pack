import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { NominatimGeocoder, TFoundAddress } from './geocoder.js';

export const ADDRESS_SEARCH = Symbol('ADDRESS_SEARCH');

/** Finds a typed street and number inside the area a city delivers to (ADR 046). */
@Injectable()
export class AddressSearchService {
  private readonly logger = new Logger(AddressSearchService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ADDRESS_SEARCH) private readonly geocoder: NominatimGeocoder | null,
  ) {}

  async search(citySlug: string, query: string): Promise<TFoundAddress[]> {
    const city = await this.prisma.city.findFirst({ where: { slug: citySlug, isActive: true } });
    if (!city) return [];
    const { _min, _max } = await this.prisma.deliveryZone.aggregate({
      where: { isActive: true, serviceArea: { status: 'ACTIVE', cityId: city.id } },
      _min: { minLat: true, minLng: true },
      _max: { maxLat: true, maxLng: true },
    });
    if (_min.minLat === null || _min.minLng === null) return [];
    if (_max.maxLat === null || _max.maxLng === null) return [];
    if (!this.geocoder) throw this.unavailable();
    try {
      return await this.geocoder.search(query, city.name, {
        minLat: Number(_min.minLat),
        minLng: Number(_min.minLng),
        maxLat: Number(_max.maxLat),
        maxLng: Number(_max.maxLng),
      });
    } catch (error) {
      // The typed address is personal data and stays out of the log.
      this.logger.warn(`Address search failed: ${String(error)}`);
      throw this.unavailable();
    }
  }

  private unavailable() {
    return new AppException('SERVICE_UNAVAILABLE', HttpStatus.SERVICE_UNAVAILABLE);
  }
}
