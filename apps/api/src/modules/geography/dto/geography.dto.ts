import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsLatitude, IsLongitude, IsString, Length, MaxLength } from 'class-validator';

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
  @ApiPropertyOptional({ description: 'Extra gross RSD per delivery; "0.00" = none' })
  surcharge?: string;
}

export class DeliveryZonesQueryDto {
  @IsString() @MaxLength(64) @ApiProperty({ example: 'kragujevac' }) city: string;
}

export class AddressSearchQueryDto extends DeliveryZonesQueryDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(3, 120)
  @ApiProperty({ example: 'Kralja Petra 10' })
  query: string;
}

export class FoundAddressDto {
  @ApiProperty() street: string;
  @ApiProperty({ type: String, nullable: true, description: 'null: only the street was found' })
  houseNumber: string | null;
  @ApiProperty({ type: String, nullable: true }) postalCode: string | null;
  @ApiProperty({ type: String, nullable: true }) district: string | null;
  @ApiProperty() lat: number;
  @ApiProperty() lng: number;
}

export class PublicDeliveryZoneDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'GeoJSON Polygon/MultiPolygon [lng, lat]',
  })
  geometry: Record<string, unknown>;
  @ApiProperty({ description: 'Extra gross RSD per delivery; "0.00" = none' }) surcharge: string;
}
