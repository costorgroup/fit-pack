import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { CALORIE_TIERS, type TCalorieTier } from '../../catalog/calc/calorie-levels.js';
import { ALLERGEN_DECLARATIONS, ExclusionInputDto } from '../../catalog/dto/food-profile.dto.js';
import { DELIVERY_MODES, OFFERED_DELIVERY_MODES } from '../../menus/dto/menu.dto.js';
import { ONBOARDING_STATES } from '../../users/dto/me.dto.js';

export class ProfileStepDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  @ApiProperty({ example: 'Ana' })
  displayName: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  @ApiPropertyOptional({ example: '064 123 4567' })
  phone?: string;
}

export class AddressStepDto {
  @IsUUID()
  @ApiProperty({ description: 'A serviceable address of the current user.' })
  addressId: string;
}

export class OnboardingStepStatusDto {
  @ApiProperty({ enum: ONBOARDING_STATES, enumName: 'OnboardingState' }) step: string;
  @ApiProperty() completed: boolean;
  @ApiProperty({ description: 'False for steps delivered in a later implementation phase.' })
  available: boolean;
}

// ── Phase 3 steps ────────────────────────────────────────────────────────────

export class PreferencesStepDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Diet program (style, not medical)',
  })
  programId?: string | null;

  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ExclusionInputDto)
  @ApiProperty({ type: [ExclusionInputDto], description: 'Preferences, not safety constraints' })
  excludedIngredients: ExclusionInputDto[];
}

export class AllergenStepDto {
  @IsIn(ALLERGEN_DECLARATIONS)
  @ApiProperty({ enum: ALLERGEN_DECLARATIONS })
  declaration: (typeof ALLERGEN_DECLARATIONS)[number];

  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(32, { each: true })
  @ApiProperty({ type: [String] })
  allergenCodes: string[];

  @IsBoolean() @ApiProperty() acceptAllergenPolicy: boolean;
}

export class MealsStepDto {
  @IsUUID() @ApiProperty() packageTemplateId: string;
  @IsIn(CALORIE_TIERS) @ApiProperty({ enum: CALORIE_TIERS }) portionTier: TCalorieTier;
}

export class DeliveryModeStepDto {
  @IsIn(OFFERED_DELIVERY_MODES)
  @ApiProperty({ enum: OFFERED_DELIVERY_MODES })
  deliveryMode: (typeof OFFERED_DELIVERY_MODES)[number];
}

export class DeliveryWindowStepDto {
  @IsObject()
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'Delivery period id → window id',
  })
  windows: Record<string, string>;
}

export class PackageStepDto {
  @IsUUID() @ApiProperty() durationId: string;
  @IsIn([5, 7])
  @ApiProperty({ enum: [5, 7], description: '5 = weekdays only, 7 = every day' })
  daysPerWeek: 5 | 7;
  @IsOptional()
  @IsString()
  @MaxLength(32)
  @ApiPropertyOptional({ type: String, nullable: true })
  promoCode?: string | null;
}

export class ReviewStepDto {
  @IsUUID() @ApiProperty() quoteId: string;
}

export class PlanDraftDto {
  @ApiProperty({ type: String, nullable: true }) programId: string | null;
  @ApiProperty({ type: String, nullable: true }) packageTemplateId: string | null;
  @ApiProperty({ enum: CALORIE_TIERS, nullable: true, type: String })
  portionTier: TCalorieTier | null;
  @ApiProperty({ type: Number, nullable: true }) daysPerWeek: number | null;
  @ApiProperty({ enum: DELIVERY_MODES, nullable: true, type: String })
  deliveryMode: (typeof DELIVERY_MODES)[number] | null;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'string' } })
  windows: Record<string, string>;
  @ApiProperty({ type: String, nullable: true }) durationId: string | null;
  @ApiProperty({ type: String, nullable: true }) promoCode: string | null;
  @ApiProperty({ type: String, nullable: true }) quoteId: string | null;
}

export class OnboardingDto {
  @ApiProperty({
    enum: ONBOARDING_STATES,
    enumName: 'OnboardingState',
    description: 'Next step to complete.',
  })
  state: (typeof ONBOARDING_STATES)[number];
  @ApiProperty({ type: [OnboardingStepStatusDto] }) steps: OnboardingStepStatusDto[];
  @ApiProperty({ type: String, nullable: true }) displayName: string | null;
  @ApiProperty({ type: String, nullable: true }) phoneE164: string | null;
  @ApiProperty({ type: String, nullable: true }) addressId: string | null;
  @ApiProperty({ enum: ALLERGEN_DECLARATIONS, nullable: true, type: String })
  allergenDeclaration: (typeof ALLERGEN_DECLARATIONS)[number] | null;
  @ApiProperty({ type: PlanDraftDto }) plan: PlanDraftDto;
}
