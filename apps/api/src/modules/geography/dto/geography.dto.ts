import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsLatitude, IsLongitude } from 'class-validator';

export class CityDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
  @ApiProperty({ example: 44.0128 }) centerLat: number;
  @ApiProperty({ example: 20.9114 }) centerLng: number;
}

export class CoordinatesQueryDto {
  @Type(() => Number)
  @IsLatitude()
  @ApiProperty({ example: 44.0128 })
  lat: number;

  @Type(() => Number)
  @IsLongitude()
  @ApiProperty({ example: 20.9114 })
  lng: number;
}

export class ServiceabilityDto {
  @ApiProperty() serviceable: boolean;
  @ApiPropertyOptional() cityId?: string;
  @ApiPropertyOptional() zoneName?: string;
}
