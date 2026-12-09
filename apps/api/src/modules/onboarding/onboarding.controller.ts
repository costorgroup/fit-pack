import { Body, Controller, Get, HttpCode, Post, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentPrincipal, HouseholdScoped } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { QuoteDto } from '../pricing/dto/pricing.dto.js';
import {
  AddressStepDto,
  AllergenStepDto,
  DeliveryModeStepDto,
  DeliveryWindowStepDto,
  MealsStepDto,
  OnboardingDto,
  PackageStepDto,
  PreferencesStepDto,
  ProfileStepDto,
  ReviewStepDto,
} from './dto/onboarding.dto.js';
import { OnboardingService } from './onboarding.service.js';

@ApiTags('me')
@HouseholdScoped()
@Controller('me/onboarding')
export class OnboardingController {
  constructor(private readonly onboarding: OnboardingService) {}

  @Get()
  @ApiOperation({ operationId: 'getMyOnboarding' })
  @ApiOkResponse({ type: OnboardingDto })
  get(@CurrentPrincipal() p: TAuthPrincipal): Promise<OnboardingDto> {
    return this.onboarding.get(p.userId);
  }

  @Put('steps/profile')
  @ApiOperation({ operationId: 'saveOnboardingProfile' })
  @ApiOkResponse({ type: OnboardingDto })
  profile(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: ProfileStepDto,
  ): Promise<OnboardingDto> {
    return this.onboarding.saveProfile(p.userId, dto);
  }

  @Put('steps/address')
  @ApiOperation({ operationId: 'saveOnboardingAddress' })
  @ApiOkResponse({ type: OnboardingDto })
  address(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: AddressStepDto,
  ): Promise<OnboardingDto> {
    return this.onboarding.saveAddress(p.userId, dto);
  }

  @Put('steps/preferences')
  @ApiOperation({ operationId: 'saveOnboardingPreferences' })
  @ApiOkResponse({ type: OnboardingDto })
  preferences(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: PreferencesStepDto,
    @Req() req: Request,
  ): Promise<OnboardingDto> {
    return this.onboarding.savePreferences(p.userId, dto, req);
  }

  @Put('steps/allergens')
  @ApiOperation({ operationId: 'saveOnboardingAllergens' })
  @ApiOkResponse({ type: OnboardingDto })
  allergens(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: AllergenStepDto,
    @Req() req: Request,
  ): Promise<OnboardingDto> {
    return this.onboarding.saveAllergens(p.userId, dto, req);
  }

  @Put('steps/meals')
  @ApiOperation({ operationId: 'saveOnboardingMeals' })
  @ApiOkResponse({ type: OnboardingDto })
  meals(@CurrentPrincipal() p: TAuthPrincipal, @Body() dto: MealsStepDto): Promise<OnboardingDto> {
    return this.onboarding.saveMeals(p.userId, dto);
  }

  @Put('steps/delivery-mode')
  @ApiOperation({ operationId: 'saveOnboardingDeliveryMode' })
  @ApiOkResponse({ type: OnboardingDto })
  deliveryMode(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: DeliveryModeStepDto,
  ): Promise<OnboardingDto> {
    return this.onboarding.saveDeliveryMode(p.userId, dto);
  }

  @Put('steps/delivery-windows')
  @ApiOperation({ operationId: 'saveOnboardingDeliveryWindows' })
  @ApiOkResponse({ type: OnboardingDto })
  windows(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: DeliveryWindowStepDto,
  ): Promise<OnboardingDto> {
    return this.onboarding.saveWindows(p.userId, dto);
  }

  @Put('steps/package')
  @ApiOperation({ operationId: 'saveOnboardingPackage' })
  @ApiOkResponse({ type: OnboardingDto })
  package(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: PackageStepDto,
  ): Promise<OnboardingDto> {
    return this.onboarding.savePackage(p.userId, p.emailVerified, dto);
  }

  @Post('quote')
  @HttpCode(201)
  @ApiOperation({ operationId: 'quoteOnboardingPlan', summary: 'Quote for the saved plan draft' })
  @ApiOkResponse({ type: QuoteDto })
  quote(@CurrentPrincipal() p: TAuthPrincipal): Promise<QuoteDto> {
    return this.onboarding.quote(p.userId, p.emailVerified);
  }

  @Put('steps/review')
  @ApiOperation({ operationId: 'saveOnboardingReview' })
  @ApiOkResponse({ type: OnboardingDto })
  review(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: ReviewStepDto,
  ): Promise<OnboardingDto> {
    return this.onboarding.saveReview(p.userId, p.emailVerified, dto);
  }
}
