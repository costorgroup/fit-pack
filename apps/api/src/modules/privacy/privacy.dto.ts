import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class NotificationPreferencesDto {
  @IsBoolean() @ApiProperty() cutoffReminders: boolean;
  @IsBoolean() @ApiProperty() deliveryUpdates: boolean;
  /** Plan ends soon: when to renew, next prices (ADR 030). Optional on input for older apps. */
  @IsOptional() @IsBoolean() @ApiProperty() renewalReminders: boolean;
  @IsBoolean() @ApiProperty() marketing: boolean;
}

export class DeletionRequestInputDto {
  @IsOptional() @IsString() @MaxLength(1000) @ApiPropertyOptional() message?: string;
}

export class PrivacyRequestDto {
  @ApiProperty() id: string;
  @ApiProperty() status: string;
  @ApiProperty({ type: String, nullable: true }) message: string | null;
  @ApiProperty({ type: String, nullable: true }) decisionNote: string | null;
  @ApiProperty() createdAt: string;
  @ApiProperty({ type: String, nullable: true }) decidedAt: string | null;
}

export class AdminPrivacyRequestDto extends PrivacyRequestDto {
  @ApiProperty() userId: string;
  @ApiProperty() email: string;
  @ApiProperty({ type: String, nullable: true }) displayName: string | null;
  @ApiProperty({ description: 'Active plans or unpaid cash block anonymisation' })
  blockers: string[];
}

export class DecidePrivacyRequestDto {
  @IsString() @MinLength(3) @MaxLength(500) @ApiProperty() note: string;
}
