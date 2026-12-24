import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/auth/auth.decorators.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AddressSearchService } from './address-search.service.js';
import {
  AddressSearchQueryDto,
  CityDto,
  CoordinatesQueryDto,
  DeliveryZonesQueryDto,
  FoundAddressDto,
  PublicDeliveryZoneDto,
  ServiceabilityDto,
} from './dto/geography.dto.js';
import { ServiceabilityService } from './serviceability.service.js';

@ApiTags('public')
@Controller('public')
export class PublicGeographyController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly serviceability: ServiceabilityService,
    private readonly addressSearch: AddressSearchService,
  ) {}

  @Get('cities')
  @Public()
  @Header('Cache-Control', 'public, max-age=300')
  @ApiOperation({ operationId: 'listCities', summary: 'Cities currently offering delivery' })
  @ApiOkResponse({ type: [CityDto] })
  async cities(): Promise<CityDto[]> {
    const cities = await this.prisma.city.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
    return cities.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      centerLat: c.centerLat.toNumber(),
      centerLng: c.centerLng.toNumber(),
    }));
  }

  @Get('delivery-zones')
  @Public()
  @Header('Cache-Control', 'public, max-age=300')
  @ApiOperation({
    operationId: 'listDeliveryZones',
    summary: 'Outlines of the active delivery zones of a city',
  })
  @ApiOkResponse({ type: [PublicDeliveryZoneDto] })
  async zones(@Query() query: DeliveryZonesQueryDto): Promise<PublicDeliveryZoneDto[]> {
    return this.serviceability.zones(query.city);
  }

  @Get('address-search')
  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'searchAddress',
    summary: 'Coordinates of a typed street and number, inside the delivery area of a city',
  })
  @ApiOkResponse({ type: [FoundAddressDto] })
  async search(@Query() query: AddressSearchQueryDto): Promise<FoundAddressDto[]> {
    return this.addressSearch.search(query.city, query.query);
  }

  @Get('serviceability')
  @Public()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'checkServiceability',
    summary: 'Is delivery available at these coordinates?',
  })
  @ApiOkResponse({ type: ServiceabilityDto })
  async check(@Query() query: CoordinatesQueryDto): Promise<ServiceabilityDto> {
    const result = await this.serviceability.check(query.lat, query.lng);
    if (!result.serviceable) return { serviceable: false };
    const surchargeOf = await this.serviceability.surcharges(result.cityId);
    return {
      serviceable: true,
      cityId: result.cityId,
      zoneName: result.zoneName,
      surcharge: surchargeOf(result.deliveryZoneId),
    };
  }
}
