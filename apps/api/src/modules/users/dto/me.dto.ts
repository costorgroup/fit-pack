import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export const THEME_MODES = ['LIGHT', 'DARK', 'SYSTEM'] as const;
export const ONBOARDING_STATES = [
  'NOT_STARTED',
  'PROFILE',
  'ADDRESS',
  'PREFERENCES',
  'ALLERGEN_SAFETY',
  'MEAL_PREFERENCES',
  'DELIVERY_MODE',
  'DELIVERY_WINDOW',
  'PACKAGE_SELECTION',
  'REVIEW',
  'COMPLETE',
] as const;

export class MeDto {
  @ApiProperty() id: string;
  @ApiProperty() email: string;
  @ApiProperty() emailVerified: boolean;
  @ApiProperty({ type: String, nullable: true }) displayName: string | null;
  @ApiProperty({ type: String, nullable: true, example: '+381641234567' }) phoneE164: string | null;
  @ApiProperty({ enum: THEME_MODES, enumName: 'ThemeMode' })
  themeMode: (typeof THEME_MODES)[number];
  @ApiProperty({ enum: ['CUSTOMER', 'STAFF'], enumName: 'SessionAudience' }) audience:
    | 'CUSTOMER'
    | 'STAFF';
  @ApiProperty({ type: [String] }) roles: string[];
  @ApiProperty({ type: [String], description: 'Granted permissions (STAFF sessions only).' })
  permissions: string[];
  @ApiProperty({ enum: ONBOARDING_STATES, enumName: 'OnboardingState' })
  onboardingState: (typeof ONBOARDING_STATES)[number];
  @ApiProperty() createdAt: string;
  @ApiProperty({ description: 'Staff two-factor sign-in confirmed' }) mfaEnabled: boolean;
  @ApiProperty({ description: 'Policy requires enrollment before admin work' })
  mfaEnrollmentRequired: boolean;
}

export class UpdateMeDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  @ApiProperty({ required: false })
  displayName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  @ApiProperty({
    required: false,
    type: String,
    nullable: true,
    description: 'Serbian number; empty string removes it.',
  })
  phone?: string;

  @IsOptional()
  @IsEnum(THEME_MODES)
  @ApiProperty({ required: false, enum: THEME_MODES, enumName: 'ThemeMode' })
  themeMode?: (typeof THEME_MODES)[number];
}

export class SessionDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: ['WEB', 'ADMIN', 'MOBILE', 'OTHER'], enumName: 'ClientType' })
  clientType: string;
  @ApiProperty({ type: String, nullable: true }) userAgent: string | null;
  @ApiProperty({ example: 'Chrome na Windows-u' }) deviceLabel: string;
  @ApiProperty() createdAt: string;
  @ApiProperty() lastUsedAt: string;
  @ApiProperty() current: boolean;
}
