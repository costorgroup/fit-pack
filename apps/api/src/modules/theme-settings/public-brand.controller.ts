import { Controller, Get, Header } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth/auth.decorators.js';
import { ErrorResponseDto } from '../../common/exceptions/error-response.dto.js';
import { PublicBrandDto } from './public-brand.dto.js';
import { ThemeSettingsService } from './theme-settings.service.js';

@ApiTags('public')
@Controller('public/brand')
export class PublicBrandController {
  constructor(private readonly themeSettings: ThemeSettingsService) {}

  @Get()
  @Public()
  @Header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  @ApiOperation({ operationId: 'getPublicBrand', summary: 'Public brand settings (accent, logos)' })
  @ApiOkResponse({ type: PublicBrandDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto, description: 'Brand settings not configured.' })
  getPublicBrand(): Promise<PublicBrandDto> {
    return this.themeSettings.getPublicBrand();
  }
}
