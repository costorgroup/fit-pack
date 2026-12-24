import { Body, Controller, Get, Put, Query, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, HouseholdScoped, Public } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { PrismaService } from '../../database/prisma.service.js';
import {
  ExclusionTileDto,
  FoodProfileDto,
  PublicAllergenDto,
  PublicIngredientOptionDto,
  UpdateFoodProfileDto,
} from './dto/food-profile.dto.js';
import { FoodProfileService } from './food-profile.service.js';

@ApiTags('food-profile')
@HouseholdScoped()
@Controller()
export class FoodProfileController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: FoodProfileService,
  ) {}

  @Get('catalog/exclusion-tiles')
  @ApiOperation({
    operationId: 'listExclusionTiles',
    summary: 'Picture tiles for "foods I do not eat": active ingredients marked for onboarding',
  })
  @ApiOkResponse({ type: [ExclusionTileDto] })
  async exclusionTiles(): Promise<ExclusionTileDto[]> {
    const rows = await this.prisma.ingredient.findMany({
      where: { isActive: true, deletedAt: null, showInOnboarding: true },
      select: {
        id: true,
        name: true,
        illustration: true,
        svgMarkup: true,
        category: { select: { name: true } },
      },
      orderBy: [
        { category: { sortOrder: 'asc' } },
        { onboardingSortOrder: 'asc' },
        { name: 'asc' },
      ],
    });
    return rows.map((r) => ({ ...r, category: r.category?.name ?? null }));
  }

  @Get('public/allergens')
  @Public()
  @ApiOperation({ operationId: 'listPublicAllergens' })
  @ApiOkResponse({ type: [PublicAllergenDto] })
  async allergens(): Promise<PublicAllergenDto[]> {
    const rows = await this.prisma.allergen.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    return rows.map(({ code, label, description }) => ({ code, label, description }));
  }

  @Get('catalog/ingredients')
  @ApiOperation({
    operationId: 'searchIngredientsForProfile',
    summary: 'Names only, for exclusions (all active ingredients without a search term)',
  })
  @ApiQuery({ name: 'search', required: false })
  @ApiOkResponse({ type: [PublicIngredientOptionDto] })
  async ingredients(@Query('search') search?: string): Promise<PublicIngredientOptionDto[]> {
    const term = search?.trim().slice(0, 60);
    const rows = await this.prisma.ingredient.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        ...(term
          ? {
              OR: [
                { name: { contains: term, mode: 'insensitive' } },
                { aliases: { some: { alias: { contains: term, mode: 'insensitive' } } } },
              ],
            }
          : {}),
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
      // Without a term: the whole active list, so clients can offer common-ingredient tiles.
      take: term ? 30 : 500,
    });
    return rows;
  }

  @Get('me/food-profile')
  @ApiOperation({ operationId: 'getFoodProfile' })
  @ApiOkResponse({ type: FoodProfileDto })
  get(@CurrentPrincipal() p: TAuthPrincipal): Promise<FoodProfileDto> {
    return this.profiles.get(p.userId);
  }

  @Put('me/food-profile')
  @ApiOperation({ operationId: 'updateFoodProfile' })
  @ApiOkResponse({ type: FoodProfileDto })
  update(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: UpdateFoodProfileDto,
    @Req() req: Request,
  ): Promise<FoodProfileDto> {
    return this.profiles.update(p.userId, dto, req);
  }
}
