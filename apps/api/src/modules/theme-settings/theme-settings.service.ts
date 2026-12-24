import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { type PublicBrandDto } from './public-brand.dto.js';

export const DEFAULT_BRAND_KEY = 'default';

@Injectable()
export class ThemeSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicBrand(): Promise<PublicBrandDto> {
    const row = await this.prisma.publicBrandSetting.findUnique({
      where: { key: DEFAULT_BRAND_KEY },
    });
    // Missing configuration is an operational error (run the seed), not something to mask.
    if (!row) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    return {
      companyName: row.companyName,
      accentHex: row.accentHex,
      logoLightUrl: row.logoLightUrl,
      logoDarkUrl: row.logoDarkUrl,
      supportEmail: row.supportEmail,
      supportPhone: row.supportPhone,
      viberPhone: row.viberPhone,
      whatsappPhone: row.whatsappPhone,
      instagramUrl: row.instagramUrl,
      facebookUrl: row.facebookUrl,
      tiktokUrl: row.tiktokUrl,
      appStoreUrl: row.appStoreUrl,
      playStoreUrl: row.playStoreUrl,
      version: row.version,
    };
  }
}
