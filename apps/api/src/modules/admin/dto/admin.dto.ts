import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class PageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ default: 1 })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @ApiPropertyOptional({ default: 25, maximum: 100 })
  pageSize: number = 25;
}

export class CustomerQueryDto extends PageQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  @ApiPropertyOptional({ description: 'Email or name contains' })
  search?: string;
}

export class AuditQueryDto extends PageQueryDto {
  @IsOptional() @IsString() @MaxLength(64) @ApiPropertyOptional() entityType?: string;
  @IsOptional() @IsString() @MaxLength(64) @ApiPropertyOptional() action?: string;
}

export class DashboardSummaryDto {
  @ApiProperty() customers: number;
  @ApiProperty() verifiedCustomers: number;
  @ApiProperty() customersWithServiceableAddress: number;
  @ApiProperty() staff: number;
  @ApiProperty() activeCities: number;
  @ApiProperty() activeDeliveryZones: number;
}

export class RoleDto {
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty() isStaff: boolean;
  @ApiProperty({ type: [String] }) permissions: string[];
}

export class StaffMemberDto {
  @ApiProperty() id: string;
  @ApiProperty() email: string;
  @ApiProperty({ type: String, nullable: true }) displayName: string | null;
  @ApiProperty({ enum: ['ACTIVE', 'DISABLED'], enumName: 'UserStatus' }) status:
    | 'ACTIVE'
    | 'DISABLED';
  @ApiProperty({ type: [String] }) roles: string[];
  @ApiProperty({ description: 'Invited but has not set a password yet.' }) invitePending: boolean;
  @ApiProperty({ type: String, nullable: true }) lastLoginAt: string | null;
  @ApiProperty() createdAt: string;
}

const ROLE_CODE = /^[A-Z_]{2,64}$/;

export class InviteStaffDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Unesite ispravnu adresu e-pošte.' })
  @ApiProperty()
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  @ApiPropertyOptional()
  displayName?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Izaberite bar jednu ulogu.' })
  @ArrayMaxSize(12)
  @Matches(ROLE_CODE, { each: true })
  @ApiProperty({ type: [String], example: ['KITCHEN_MANAGER'] })
  roleCodes: string[];
}

export class SetStaffRolesDto {
  @IsArray()
  @ArrayMaxSize(12)
  @Matches(ROLE_CODE, { each: true })
  @ApiProperty({
    type: [String],
    description: 'Complete set of staff roles; empty removes staff access.',
  })
  roleCodes: string[];

  @IsString()
  @MinLength(3)
  @MaxLength(500)
  @ApiProperty({ description: 'Required for the audit log.' })
  reason: string;
}

export class ReasonDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  @ApiProperty({ description: 'Required for the audit log.' })
  reason: string;
}

export class CustomerListItemDto {
  @ApiProperty() id: string;
  @ApiProperty({ description: "Contact e-mail (the owner's for a household member)" })
  email: string;
  @ApiProperty({ description: 'Managed by another customer (ADR 019)' }) householdMember: boolean;
  @ApiProperty({ type: String, nullable: true }) displayName: string | null;
  @ApiProperty() emailVerified: boolean;
  @ApiProperty({ enum: ['ACTIVE', 'DISABLED'], enumName: 'UserStatus' }) status:
    | 'ACTIVE'
    | 'DISABLED';
  @ApiProperty() onboardingState: string;
  @ApiProperty() addressCount: number;
  @ApiProperty({ type: String, nullable: true, description: 'Delivery city (ADR 034)' })
  cityName: string | null;
  @ApiProperty() createdAt: string;
}

export class CustomerPageDto {
  @ApiProperty({ type: [CustomerListItemDto] }) items: CustomerListItemDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() pageSize: number;
}

export class AuditEntryDto {
  @ApiProperty() id: string;
  @ApiProperty() action: string;
  @ApiProperty() entityType: string;
  @ApiProperty({ type: String, nullable: true }) entityId: string | null;
  @ApiProperty({ type: String, nullable: true }) actorEmail: string | null;
  @ApiProperty({ type: String, nullable: true }) reason: string | null;
  @ApiProperty({ type: 'object', nullable: true, additionalProperties: true }) before: unknown;
  @ApiProperty({ type: 'object', nullable: true, additionalProperties: true }) after: unknown;
  @ApiProperty() createdAt: string;
}

export class AuditPageDto {
  @ApiProperty({ type: [AuditEntryDto] }) items: AuditEntryDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() pageSize: number;
}
