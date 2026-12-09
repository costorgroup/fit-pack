import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Put, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, HouseholdScoped } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import {
  AddMeasurementDto,
  NutritionDto,
  NutritionRecommendationDto,
  NutritionReminderDto,
  SaveNutritionProfileDto,
} from './dto/nutrition.dto.js';
import { NutritionService } from './nutrition.service.js';

@ApiTags('nutrition')
@HouseholdScoped()
@Controller('me/nutrition')
export class NutritionController {
  constructor(private readonly nutrition: NutritionService) {}

  @Get()
  @ApiOperation({ operationId: 'getNutrition', summary: 'Body data, daily targets and history' })
  @ApiOkResponse({ type: NutritionDto })
  get(@CurrentPrincipal() p: TAuthPrincipal): Promise<NutritionDto> {
    return this.nutrition.get(p.userId);
  }

  @Put()
  @ApiOperation({ operationId: 'saveNutritionProfile', summary: 'Requires explicit consent' })
  @ApiOkResponse({ type: NutritionDto })
  save(
    @Body() dto: SaveNutritionProfileDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ): Promise<NutritionDto> {
    return this.nutrition.save(p.userId, dto, req);
  }

  @Post('measurements')
  @HttpCode(200)
  @ApiOperation({ operationId: 'addBodyMeasurement' })
  @ApiOkResponse({ type: NutritionDto })
  addMeasurement(
    @Body() dto: AddMeasurementDto,
    @CurrentPrincipal() p: TAuthPrincipal,
  ): Promise<NutritionDto> {
    return this.nutrition.addMeasurement(p.userId, dto);
  }

  @Patch('reminder')
  @ApiOperation({ operationId: 'setNutritionReminder' })
  @ApiOkResponse({ type: NutritionDto })
  reminder(
    @Body() dto: NutritionReminderDto,
    @CurrentPrincipal() p: TAuthPrincipal,
  ): Promise<NutritionDto> {
    return this.nutrition.setReminder(p.userId, dto);
  }

  @Delete()
  @ApiOperation({ operationId: 'deleteNutritionProfile', summary: 'Withdraws consent' })
  @ApiOkResponse({ type: NutritionDto })
  remove(@CurrentPrincipal() p: TAuthPrincipal, @Req() req: Request): Promise<NutritionDto> {
    return this.nutrition.remove(p.userId, req);
  }

  @Get('recommendation')
  @ApiOperation({ operationId: 'getNutritionRecommendation' })
  @ApiOkResponse({ type: NutritionRecommendationDto })
  recommendation(@CurrentPrincipal() p: TAuthPrincipal): Promise<NutritionRecommendationDto> {
    return this.nutrition.recommendation(p.userId);
  }
}
