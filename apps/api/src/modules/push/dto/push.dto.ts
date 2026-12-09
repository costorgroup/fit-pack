import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const PUSH_PLATFORMS = ['IOS', 'ANDROID'] as const;

export class RegisterPushDeviceDto {
  @IsString()
  @MaxLength(200)
  @ApiProperty({ example: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]' })
  token: string;
  @IsIn(PUSH_PLATFORMS) @ApiProperty({ enum: PUSH_PLATFORMS }) platform: 'IOS' | 'ANDROID';
  @IsOptional() @IsString() @MaxLength(40) @ApiPropertyOptional() appVersion?: string;
}

export class PushTokenDto {
  @IsString() @MaxLength(200) @ApiProperty() token: string;
}

export class PushDeviceDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: PUSH_PLATFORMS }) platform: string;
  @ApiProperty({ type: String, nullable: true }) appVersion: string | null;
  @ApiProperty({ description: 'A development token: messages are only recorded' })
  development: boolean;
  @ApiProperty() createdAt: string;
  @ApiProperty() lastSeenAt: string;
}

export class DevPushMessageDto {
  @ApiProperty() id: string;
  @ApiProperty() userId: string;
  @ApiProperty({ description: 'E-mail of the account whose phone receives it' }) to: string;
  @ApiProperty() platform: string;
  @ApiProperty() template: string;
  @ApiProperty() title: string;
  @ApiProperty() body: string;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  data: Record<string, unknown> | null;
  @ApiProperty() status: string;
  @ApiProperty() createdAt: string;
}
