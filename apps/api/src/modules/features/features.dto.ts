import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsString, MaxLength, MinLength } from 'class-validator';

export class FeatureSwitchDto {
  @ApiProperty({ description: 'Stable key, e.g. accounts.registration' }) key: string;
  @ApiProperty() label: string;
  @ApiProperty() description: string;
  @ApiProperty() isEnabled: boolean;
  @ApiProperty({ description: 'Value used until an administrator changes it' })
  defaultEnabled: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'Last change (null = default)' })
  updatedAt: string | null;
}

export class UpdateFeatureSwitchDto {
  @IsBoolean() @ApiProperty() isEnabled: boolean;
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  @ApiProperty({ description: 'Audit reason' })
  reason: string;
}

/** What sign-in pages need to know before rendering (ADR 033); safe to show to anyone. */
export class PublicFeaturesDto {
  @ApiProperty({ description: 'New customers can create an account' })
  registrationEnabled: boolean;
}
