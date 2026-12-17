import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { LegalAcceptanceItemDto } from '../../legal/dto/legal.dto.js';
import { MeDto } from '../../users/dto/me.dto.js';

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

class EmailField {
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Unesite ispravnu adresu e-pošte.' })
  @MaxLength(254)
  @ApiProperty({ example: 'ana@example.rs' })
  email: string;
}

export class RegisterDto extends EmailField {
  @IsString()
  @MinLength(PASSWORD_MIN, { message: `Lozinka mora imati najmanje ${PASSWORD_MIN} karaktera.` })
  @MaxLength(PASSWORD_MAX)
  @ApiProperty({ minLength: PASSWORD_MIN, maxLength: PASSWORD_MAX })
  password: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  @ApiPropertyOptional()
  displayName?: string;

  @IsBoolean()
  @Equals(true, {
    message: 'Potrebna je saglasnost sa uslovima korišćenja i politikom privatnosti.',
  })
  @ApiProperty({ description: 'Acceptance of terms of use and privacy policy.' })
  acceptTerms: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => LegalAcceptanceItemDto)
  @ApiPropertyOptional({
    type: [LegalAcceptanceItemDto],
    description:
      'Exact versions shown (GET /v1/legal/documents): terms ACCEPTED, privacy policy ACKNOWLEDGED. Required once documents are in force.',
  })
  legalAcceptances?: LegalAcceptanceItemDto[];
}

export class LoginDto extends EmailField {
  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_MAX)
  @ApiProperty()
  password: string;

  @IsOptional()
  @IsString()
  @Matches(/^(\d{6}|[2-9A-Za-z]{4}-[2-9A-Za-z]{4})$/, {
    message: 'Unesite 6 cifara iz aplikacije ili rezervni kod.',
  })
  @ApiProperty({ required: false, description: 'Staff two-factor code or a recovery code' })
  otp?: string;
}

export class EmailOnlyDto extends EmailField {}

export class VerifyEmailDto {
  @IsOptional()
  @IsString()
  @MaxLength(128)
  @ApiPropertyOptional({ description: 'Token from the email link.' })
  token?: string;

  @IsOptional()
  @Transform(normalizeEmail)
  @IsEmail()
  @ApiPropertyOptional({ description: 'Required with `code`.' })
  email?: string;

  @IsOptional()
  @Matches(/^\d{6}$/, { message: 'Kod ima 6 cifara.' })
  @ApiPropertyOptional({ description: '6-digit code from the email.' })
  code?: string;
}

export class TokenPasswordDto {
  @IsString()
  @Length(20, 128)
  @ApiProperty()
  token: string;

  @IsString()
  @MinLength(PASSWORD_MIN, { message: `Lozinka mora imati najmanje ${PASSWORD_MIN} karaktera.` })
  @MaxLength(PASSWORD_MAX)
  @ApiProperty({ minLength: PASSWORD_MIN })
  password: string;
}

export class ChangePasswordDto {
  @IsString()
  @MaxLength(PASSWORD_MAX)
  @ApiProperty()
  currentPassword: string;

  @IsString()
  @MinLength(PASSWORD_MIN, { message: `Lozinka mora imati najmanje ${PASSWORD_MIN} karaktera.` })
  @MaxLength(PASSWORD_MAX)
  @ApiProperty({ minLength: PASSWORD_MIN })
  newPassword: string;
}

export class RefreshDto {
  @IsOptional()
  @IsString()
  @MaxLength(128)
  @ApiPropertyOptional({ description: 'Mobile only. Browsers use the refresh cookie.' })
  refreshToken?: string;
}

export class AuthResultDto {
  @ApiProperty({ type: MeDto }) user: MeDto;
  @ApiProperty() accessTokenExpiresAt: string;
  @ApiPropertyOptional({ description: 'Mobile clients only.' }) accessToken?: string;
  @ApiPropertyOptional({ description: 'Mobile clients only.' }) refreshToken?: string;
  @ApiPropertyOptional({ description: 'Mobile clients only.' }) refreshTokenExpiresAt?: string;
}

export class AcceptedDto {
  @ApiProperty() message: string;
}

/** "Nisam bio ja" link from the new-device e-mail (ADR 033). */
export class NotMeDto {
  @IsString() @Length(60, 200) @ApiProperty() token: string;
}
