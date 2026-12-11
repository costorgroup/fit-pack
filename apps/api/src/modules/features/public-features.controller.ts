import { Controller, Get, Header } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth/auth.decorators.js';
import { PublicFeaturesDto } from './features.dto.js';
import { FeaturesService } from './features.service.js';

@ApiTags('public')
@Controller('public/features')
export class PublicFeaturesController {
  constructor(private readonly features: FeaturesService) {}

  @Get()
  @Public()
  // A switch in the admin must show on the sign-up page at once.
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ operationId: 'getPublicFeatures', summary: 'Public feature switches' })
  @ApiOkResponse({ type: PublicFeaturesDto })
  async get(): Promise<PublicFeaturesDto> {
    return { registrationEnabled: await this.features.isEnabled('accounts.registration') };
  }
}
