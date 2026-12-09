import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

export class MfaStatusDto {
  @ApiProperty() enabled: boolean;
  @ApiProperty({ description: 'Required by policy for this staff account' }) required: boolean;
  @ApiProperty({ type: String, nullable: true }) enabledAt: string | null;
  @ApiProperty() recoveryCodesLeft: number;
}

export class MfaSetupDto {
  @ApiProperty({ description: 'Base32 secret for manual entry in an authenticator app' })
  secret: string;
  @ApiProperty({ description: 'otpauth:// link (authenticator apps, QR generators)' })
  otpauthUrl: string;
}

export class MfaCodeDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Unesite 6 cifara iz aplikacije.' })
  @ApiProperty({ example: '123456' })
  code: string;
}

export class MfaRecoveryCodesDto {
  @ApiProperty({ type: [String], description: 'Shown once; each works one time' })
  recoveryCodes: string[];
}
