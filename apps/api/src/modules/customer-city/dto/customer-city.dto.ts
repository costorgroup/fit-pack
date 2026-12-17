import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export const CITY_CHANGE_TIMINGS = ['ASAP', 'AFTER_PLAN'] as const;

export class CityRefDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

export class FutureDaysDto {
  @ApiProperty({ description: 'Days with meals still open for changes (can be cancelled)' })
  open: number;
  @ApiProperty({ description: 'Days already locked for the kitchen (still delivered)' })
  locked: number;
  @ApiProperty({ type: String, nullable: true }) lastDate: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Last locked day' })
  lastLockedDate: string | null;
}

export class CityChangeDto {
  @ApiProperty() id: string;
  @ApiProperty({ type: CityRefDto, nullable: true }) fromCity: CityRefDto | null;
  @ApiProperty({ type: CityRefDto }) toCity: CityRefDto;
  @ApiProperty({ enum: CITY_CHANGE_TIMINGS }) timing: string;
  @ApiProperty({ enum: ['PENDING', 'SCHEDULED', 'APPLIED', 'REJECTED', 'CANCELLED'] })
  status: string;
  @ApiProperty() byStaff: boolean;
  @ApiProperty({ type: String, nullable: true }) note: string | null;
  @ApiProperty({ type: String, nullable: true }) decisionReason: string | null;
  @ApiProperty({ type: String, nullable: true }) applyOn: string | null;
  @ApiProperty() cancelledDays: number;
  @ApiProperty() createdAt: string;
}

/** The customer's city, what they may do, and their open request (ADR 034). */
export class MyCityDto {
  @ApiProperty({ type: CityRefDto, nullable: true }) city: CityRefDto | null;
  @ApiProperty({ description: 'No order yet: the city can be chosen without a request' })
  canChooseFreely: boolean;
  @ApiProperty({ type: CityChangeDto, nullable: true }) openRequest: CityChangeDto | null;
  @ApiProperty({ type: [CityRefDto], description: 'Cities we deliver in' }) cities: CityRefDto[];
}

export class ChooseCityDto {
  @IsUUID() @ApiProperty() cityId: string;
}

export class RequestCityChangeDto {
  @IsUUID() @ApiProperty() toCityId: string;
  @IsIn(CITY_CHANGE_TIMINGS) @ApiProperty({ enum: CITY_CHANGE_TIMINGS }) timing:
    | 'ASAP'
    | 'AFTER_PLAN';
  @IsOptional() @IsString() @MaxLength(500) @ApiPropertyOptional() note?: string;
}

// ── Staff ─────────────────────────────────────────────────────────────────────

export class AdminCityChangeDto extends CityChangeDto {
  @ApiProperty() userId: string;
  @ApiProperty() customerName: string;
  @ApiProperty() customerEmail: string;
  @ApiProperty({ type: FutureDaysDto }) futureDays: FutureDaysDto;
}

export class CustomerCityDto {
  @ApiProperty({ type: CityRefDto, nullable: true }) city: CityRefDto | null;
  @ApiProperty({ type: FutureDaysDto }) futureDays: FutureDaysDto;
  @ApiProperty({ type: CityChangeDto, nullable: true }) openRequest: CityChangeDto | null;
}

export class StaffCityChangeDto {
  @IsUUID() @ApiProperty() toCityId: string;
  @IsIn(CITY_CHANGE_TIMINGS) @ApiProperty({ enum: CITY_CHANGE_TIMINGS }) timing:
    | 'ASAP'
    | 'AFTER_PLAN';
  @IsString() @MinLength(3) @MaxLength(500) @ApiProperty() reason: string;
}

export class ApproveCityChangeDto {
  @IsOptional()
  @IsIn(CITY_CHANGE_TIMINGS)
  @ApiPropertyOptional({ enum: CITY_CHANGE_TIMINGS, description: 'Override the requested timing' })
  timing?: 'ASAP' | 'AFTER_PLAN';
  @IsOptional() @IsString() @MaxLength(500) @ApiPropertyOptional() reason?: string;
}

export class RejectCityChangeDto {
  @IsString() @MinLength(3) @MaxLength(500) @ApiProperty() reason: string;
}

export class CityChangeQueryDto {
  @IsOptional()
  @IsIn(['OPEN', 'ALL'])
  @ApiPropertyOptional({ description: 'OPEN = waiting or scheduled (default)' })
  status?: 'OPEN' | 'ALL';
}
