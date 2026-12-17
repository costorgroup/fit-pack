import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export const ANNOUNCEMENT_KINDS = ['MAINTENANCE', 'PRICE_CHANGE', 'INFO'] as const;
export const ANNOUNCEMENT_AUDIENCES = [
  'ALL_CUSTOMERS',
  'CITY_CUSTOMERS',
  'ACTIVE_PLAN_CUSTOMERS',
  'STAFF',
] as const;
type TKind = (typeof ANNOUNCEMENT_KINDS)[number];
type TAudience = (typeof ANNOUNCEMENT_AUDIENCES)[number];

export class SaveAnnouncementDto {
  @IsIn(ANNOUNCEMENT_KINDS) @ApiProperty({ enum: ANNOUNCEMENT_KINDS }) kind: TKind;
  @IsString() @MinLength(3) @MaxLength(120) @ApiProperty() title: string;
  @IsString() @MinLength(3) @MaxLength(1000) @ApiProperty() body: string;
  @IsIn(ANNOUNCEMENT_AUDIENCES) @ApiProperty({ enum: ANNOUNCEMENT_AUDIENCES }) audience: TAudience;
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ type: String, nullable: true, description: 'For CITY_CUSTOMERS' })
  cityId?: string | null;
  @IsBoolean() @ApiProperty({ description: 'Banner at the top of the app' }) banner: boolean;
  @IsOptional() @IsISO8601() @ApiPropertyOptional({ type: String, nullable: true }) bannerFrom?:
    | string
    | null;
  @IsOptional() @IsISO8601() @ApiPropertyOptional({ type: String, nullable: true }) bannerUntil?:
    | string
    | null;
  @IsBoolean() @ApiProperty() email: boolean;
  @IsBoolean() @ApiProperty() push: boolean;
}

export class PublishAnnouncementDto {
  @IsOptional()
  @IsISO8601()
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Later; omit to send now' })
  sendAt?: string | null;
}

export class AnnouncementDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: ANNOUNCEMENT_KINDS }) kind: string;
  @ApiProperty() title: string;
  @ApiProperty() body: string;
  @ApiProperty({ enum: ANNOUNCEMENT_AUDIENCES }) audience: string;
  @ApiProperty({ type: String, nullable: true }) cityId: string | null;
  @ApiProperty({ type: String, nullable: true }) cityName: string | null;
  @ApiProperty() banner: boolean;
  @ApiProperty({ type: String, nullable: true }) bannerFrom: string | null;
  @ApiProperty({ type: String, nullable: true }) bannerUntil: string | null;
  @ApiProperty() email: boolean;
  @ApiProperty() push: boolean;
  @ApiProperty({ enum: ['DRAFT', 'SCHEDULED', 'SENT', 'CANCELLED'] }) status: string;
  @ApiProperty({ type: String, nullable: true }) sendAt: string | null;
  @ApiProperty({ type: String, nullable: true }) sentAt: string | null;
  @ApiProperty() recipientCount: number;
  @ApiProperty() createdBy: string;
  @ApiProperty() createdAt: string;
}

export class AudienceQueryDto {
  @IsIn(ANNOUNCEMENT_AUDIENCES) @ApiProperty({ enum: ANNOUNCEMENT_AUDIENCES }) audience: TAudience;
  @IsOptional() @IsUUID() @ApiPropertyOptional() cityId?: string;
}

export class AudienceCountDto {
  @ApiProperty() count: number;
}

/** A banner the signed-in person should see now. */
export class ActiveBannerDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: ANNOUNCEMENT_KINDS }) kind: string;
  @ApiProperty() title: string;
  @ApiProperty() body: string;
  @ApiProperty({ type: String, nullable: true }) until: string | null;
}
