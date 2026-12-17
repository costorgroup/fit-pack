import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export const LOCATION_SOURCES = ['USER_PINNED', 'DEVICE_LOCATION'] as const;

export class AddressInputDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  @ApiPropertyOptional({ example: 'Kuća' })
  label?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  @ApiProperty({ example: 'Kralja Petra I' })
  street: string;

  @IsString()
  @MinLength(1)
  @MaxLength(20)
  @ApiProperty({ example: '12' })
  houseNumber: string;

  @IsOptional()
  @Matches(/^\d{5}$/, { message: 'Poštanski broj ima 5 cifara.' })
  @ApiPropertyOptional({ example: '34000' })
  postalCode?: string;

  @IsOptional() @IsString() @MaxLength(20) @ApiPropertyOptional() entrance?: string;
  @IsOptional() @IsString() @MaxLength(20) @ApiPropertyOptional() floor?: string;
  @IsOptional() @IsString() @MaxLength(20) @ApiPropertyOptional() apartment?: string;
  @IsOptional() @IsString() @MaxLength(40) @ApiPropertyOptional() intercom?: string;
  @IsOptional() @IsString() @MaxLength(500) @ApiPropertyOptional() deliveryNotes?: string;

  @IsLatitude() @ApiProperty({ example: 44.0128 }) lat: number;
  @IsLongitude() @ApiProperty({ example: 20.9114 }) lng: number;

  @IsEnum(LOCATION_SOURCES)
  @ApiProperty({
    enum: LOCATION_SOURCES,
    enumName: 'LocationSource',
    description: 'How the coordinates were obtained.',
  })
  locationSource: (typeof LOCATION_SOURCES)[number];

  @IsOptional() @IsBoolean() @ApiPropertyOptional() isDefault?: boolean;
}

export class AddressDto {
  @ApiProperty() id: string;
  @ApiProperty({ type: String, nullable: true }) label: string | null;
  @ApiProperty() street: string;
  @ApiProperty() houseNumber: string;
  @ApiProperty({ type: String, nullable: true }) postalCode: string | null;
  @ApiProperty({ type: String, nullable: true }) entrance: string | null;
  @ApiProperty({ type: String, nullable: true }) floor: string | null;
  @ApiProperty({ type: String, nullable: true }) apartment: string | null;
  @ApiProperty({ type: String, nullable: true }) intercom: string | null;
  @ApiProperty({ type: String, nullable: true }) deliveryNotes: string | null;
  @ApiProperty() lat: number;
  @ApiProperty() lng: number;
  @ApiProperty() cityId: string;
  @ApiProperty() cityName: string;
  @ApiProperty({ type: String, nullable: true }) zoneName: string | null;
  @ApiProperty() isDefault: boolean;
  @ApiProperty() checkedAt: string;
}
