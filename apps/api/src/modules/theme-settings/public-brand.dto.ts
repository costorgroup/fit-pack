import { ApiProperty } from '@nestjs/swagger';

export class PublicBrandDto {
  @ApiProperty({ example: 'FitPack' })
  companyName: string;

  @ApiProperty({ example: '#01A07E', pattern: '^#[0-9A-Fa-f]{6}$' })
  accentHex: string;

  @ApiProperty({ type: String, nullable: true })
  logoLightUrl: string | null;

  @ApiProperty({ type: String, nullable: true })
  logoDarkUrl: string | null;

  @ApiProperty({ type: String, nullable: true })
  supportEmail: string | null;

  @ApiProperty({ type: String, nullable: true })
  supportPhone: string | null;

  @ApiProperty({ type: String, nullable: true })
  viberPhone: string | null;

  @ApiProperty({ type: String, nullable: true })
  whatsappPhone: string | null;

  @ApiProperty({ type: String, nullable: true })
  instagramUrl: string | null;

  @ApiProperty({ type: String, nullable: true })
  facebookUrl: string | null;

  @ApiProperty({ type: String, nullable: true })
  tiktokUrl: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Null until a verified App Store listing exists.',
  })
  appStoreUrl: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Null until a verified Google Play listing exists.',
  })
  playStoreUrl: string | null;

  @ApiProperty({ description: 'Increments on every change; use for cache invalidation.' })
  version: number;
}
