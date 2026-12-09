import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth/auth.decorators.js';
import { PrismaService } from '../../database/prisma.service.js';
import { CityDto, CoordinatesQueryDto, ServiceabilityDto } from './dto/geography.dto.js';
import { ServiceabilityService } from './serviceability.service.js';

@ApiTags('public')
@Controller('public')
export class PublicGeographyController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly serviceability: ServiceabilityService,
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
    return result.serviceable
      ? { serviceable: true, cityId: result.cityId, zoneName: result.zoneName }
      : { serviceable: false };
  }
}
