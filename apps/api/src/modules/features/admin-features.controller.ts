import { Body, Controller, Get, Param, Put, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, RequirePermissions } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { FeatureSwitchDto, UpdateFeatureSwitchDto } from './features.dto.js';
import { FeaturesService } from './features.service.js';

@ApiTags('admin-settings')
@Controller('admin/settings/features')
export class AdminFeaturesController {
  constructor(private readonly features: FeaturesService) {}

  @Get()
  @RequirePermissions('settings.features')
  @ApiOperation({ operationId: 'listFeatureSwitches', summary: 'Technical feature switches' })
  @ApiOkResponse({ type: [FeatureSwitchDto] })
  list() {
    return this.features.list();
  }

  @Put(':key')
  @RequirePermissions('settings.features')
  @ApiOperation({ operationId: 'updateFeatureSwitch', summary: 'Switch a feature on or off' })
  @ApiOkResponse({ type: [FeatureSwitchDto] })
  update(
    @Param('key') key: string,
    @Body() dto: UpdateFeatureSwitchDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.features.update(key, dto, p.userId, req);
  }
}
