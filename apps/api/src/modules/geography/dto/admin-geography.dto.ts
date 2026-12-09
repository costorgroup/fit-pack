import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const LAT = { min: -90, max: 90 };
const LNG = { min: -180, max: 180 };

export class AdminZoneDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty() priority: number;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'GeoJSON Polygon/MultiPolygon [lng, lat]',
  })
  geometry: Record<string, unknown>;
}

export class AdminServiceAreaDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: ['PLANNED', 'ACTIVE', 'PAUSED'] }) status: string;
  @ApiProperty({ type: [AdminZoneDto] }) zones: AdminZoneDto[];
  @ApiProperty({ type: [String] }) kitchenIds: string[];
}

export class AdminCityDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
  @ApiProperty() code: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty() centerLat: string;
  @ApiProperty() centerLng: string;
  @ApiProperty({ type: [AdminServiceAreaDto] }) serviceAreas: AdminServiceAreaDto[];
}

export class KitchenLinkDto {
  @IsUUID() @ApiProperty() serviceAreaId: string;
  @IsInt()
  @Min(0)
  @Max(10_000)
  @ApiProperty({ description: 'Lower is preferred' })
  priority: number;
}

export class AdminKitchenDto {
  @ApiProperty() id: string;
  @ApiProperty() cityId: string;
  @ApiProperty() cityName: string;
  @ApiProperty() name: string;
  @ApiProperty() addressLine: string;
  @ApiProperty() lat: string;
  @ApiProperty() lng: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty() safetyStatus: string;
  @ApiProperty({ type: Number, nullable: true }) dailyCapacityPortions: number | null;
  @ApiProperty({ type: [KitchenLinkDto] }) serviceAreas: KitchenLinkDto[];
}

export class GeographyOverviewDto {
  @ApiProperty({ type: [AdminCityDto] }) cities: AdminCityDto[];
  @ApiProperty({ type: [AdminKitchenDto] }) kitchens: AdminKitchenDto[];
}

export class CreateCityDto {
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
  @IsString()
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  @MaxLength(64)
  @ApiProperty({ example: 'kraljevo' })
  slug: string;
  @IsString() @Matches(/^[A-Z]{2,8}$/) @ApiProperty({ example: 'KV' }) code: string;
  @IsNumber() @Min(LAT.min) @Max(LAT.max) @ApiProperty() centerLat: number;
  @IsNumber() @Min(LNG.min) @Max(LNG.max) @ApiProperty() centerLng: number;
}

export class UpdateCityDto {
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
  @IsBoolean()
  @ApiProperty({ description: 'Visible to customers (only after the launch checklist)' })
  isActive: boolean;
  @IsNumber() @Min(LAT.min) @Max(LAT.max) @ApiProperty() centerLat: number;
  @IsNumber() @Min(LNG.min) @Max(LNG.max) @ApiProperty() centerLng: number;
}

export class CreateServiceAreaDto {
  @IsUUID() @ApiProperty() cityId: string;
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
}

export class UpdateServiceAreaDto {
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
  @IsIn(['PLANNED', 'ACTIVE', 'PAUSED'])
  @ApiProperty({ enum: ['PLANNED', 'ACTIVE', 'PAUSED'] })
  status: 'PLANNED' | 'ACTIVE' | 'PAUSED';
}

export class SaveZoneDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ description: 'Required when creating' })
  serviceAreaId?: string;
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
  @IsObject()
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'GeoJSON Polygon or MultiPolygon, coordinates [lng, lat]',
  })
  geometry: Record<string, unknown>;
  @IsInt() @Min(0) @Max(10_000) @ApiProperty() priority: number;
  @IsBoolean() @ApiProperty() isActive: boolean;
}

export class SaveKitchenDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ description: 'Required when creating' })
  cityId?: string;
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
  @IsString() @MinLength(5) @MaxLength(300) @ApiProperty() addressLine: string;
  @IsNumber() @Min(LAT.min) @Max(LAT.max) @ApiProperty() lat: number;
  @IsNumber() @Min(LNG.min) @Max(LNG.max) @ApiProperty() lng: number;
  @IsBoolean() @ApiProperty() isActive: boolean;
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  @ApiPropertyOptional({ type: Number, nullable: true })
  dailyCapacityPortions?: number | null;
}

export class SetKitchenLinksDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => KitchenLinkDto)
  @ApiProperty({ type: [KitchenLinkDto] })
  links: KitchenLinkDto[];
}

export class SetSafetyStatusDto {
  @IsIn(['NOT_APPROVED', 'UNDER_REVIEW', 'APPROVED', 'SUSPENDED'])
  @ApiProperty({ enum: ['NOT_APPROVED', 'UNDER_REVIEW', 'APPROVED', 'SUSPENDED'] })
  status: 'NOT_APPROVED' | 'UNDER_REVIEW' | 'APPROVED' | 'SUSPENDED';
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  @ApiProperty({ description: 'Evidence / inspection reference' })
  reason: string;
}

export class LaunchCheckDto {
  @ApiProperty() key: string;
  @ApiProperty() title: string;
  @ApiProperty() ok: boolean;
  @ApiProperty() detail: string;
  @ApiProperty({ description: 'Admin screen where it is fixed' }) href: string;
}

export class CityLaunchDto {
  @ApiProperty() cityId: string;
  @ApiProperty() cityName: string;
  @ApiProperty() ready: boolean;
  @ApiProperty({ type: [LaunchCheckDto] }) checks: LaunchCheckDto[];
}

export class KitchenLoadDayDto {
  @ApiProperty() date: string;
  @ApiProperty() meals: number;
  @ApiProperty({ type: Number, nullable: true }) utilisation: number | null;
}

export class KitchenLoadDto {
  @ApiProperty() kitchenId: string;
  @ApiProperty() kitchenName: string;
  @ApiProperty() cityName: string;
  @ApiProperty({ type: Number, nullable: true }) dailyCapacityPortions: number | null;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: [KitchenLoadDayDto] }) days: KitchenLoadDayDto[];
}
