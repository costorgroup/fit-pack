import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { MONEY, OptionalDecimalField, PORTION_TIERS } from '../../catalog/dto/common.js';
import { PRICE_GROUPS, type TPriceGroup } from '../../pricing/calc/price-group.js';

/** Every mode that may appear in history (MULTIPLE_DAILY is no longer offered, ADR 026). */
export const DELIVERY_MODES = ['MULTIPLE_DAILY', 'DAILY', 'EVERY_TWO_DAYS'] as const;
/** What customers can choose: one delivery a day or one every two days (ADR 026). */
export const OFFERED_DELIVERY_MODES = ['DAILY', 'EVERY_TWO_DAYS'] as const;
/** Weekdays only (Mon–Fri) or every day (ADR 026). */
export const OFFERED_DAYS_PER_WEEK = [5, 7] as const;
export const ALLERGEN_CONTROLS = ['ABSENT_FROM_SITE', 'CONTROLLED', 'NOT_CONTROLLED'] as const;
export const MENU_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export const OPTION_STATUSES = [
  'ELIGIBLE',
  'NOT_ELIGIBLE',
  'REQUIRES_MANUAL_REVIEW',
  'MODE_INCOMPATIBLE',
  'NOT_IN_PROGRAM',
  'EXCLUDED_PREFERENCE',
] as const;
export const PROFILE_STATUSES = ['SAFE', 'REQUIRES_MANUAL_REVIEW', 'NOT_ELIGIBLE'] as const;
export const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const DateField = (description?: string) =>
  applyDecorators(
    IsString(),
    Matches(LOCAL_DATE, { message: 'Datum u formatu GGGG-MM-DD.' }),
    ApiProperty({ example: '2026-12-07', description }),
  );

// ── Kitchen safety ────────────────────────────────────────────────────────────

export class KitchenDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() cityId: string;
  @ApiProperty() cityName: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ enum: ['NOT_APPROVED', 'UNDER_REVIEW', 'APPROVED', 'SUSPENDED'] })
  safetyStatus: string;
}

export class AllergenControlDto {
  @ApiProperty() allergenCode: string;
  @ApiProperty() allergenLabel: string;
  @ApiProperty({ enum: ALLERGEN_CONTROLS, nullable: true, type: String })
  control: (typeof ALLERGEN_CONTROLS)[number] | null;
  @ApiProperty({ type: String, nullable: true }) evidence: string | null;
  @ApiProperty({ type: String, nullable: true }) reviewedAt: string | null;
}

export class RecipeValidationDto {
  @ApiProperty() recipeVersionId: string;
  @ApiProperty() recipeName: string;
  @ApiProperty() version: number;
  @ApiProperty() mealCategory: string;
  @ApiProperty({ type: String, nullable: true }) validationId: string | null;
  @ApiProperty({ type: Number, nullable: true }) validatedHoldingHours: number | null;
  @ApiProperty({ type: String, nullable: true }) evidence: string | null;
  @ApiProperty({ type: String, nullable: true }) validatedAt: string | null;
  @ApiProperty({ enum: DELIVERY_MODES, isArray: true }) compatibleModes: string[];
}

export class ModeRequirementDto {
  @ApiProperty() serviceAreaName: string;
  @ApiProperty({ enum: DELIVERY_MODES }) mode: string;
  @ApiProperty() isEnabled: boolean;
  @ApiProperty() minHoldingHours: number;
}

export class KitchenSafetyDto {
  @ApiProperty({ type: KitchenDto }) kitchen: KitchenDto;
  @ApiProperty({ type: [AllergenControlDto] }) controls: AllergenControlDto[];
  @ApiProperty({ type: [RecipeValidationDto] }) recipes: RecipeValidationDto[];
  @ApiProperty({ type: [ModeRequirementDto] }) modes: ModeRequirementDto[];
}

export class SetAllergenControlDto {
  @IsString() @MaxLength(32) @ApiProperty() allergenCode: string;
  @IsIn(ALLERGEN_CONTROLS)
  @ApiProperty({ enum: ALLERGEN_CONTROLS })
  control: (typeof ALLERGEN_CONTROLS)[number];
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  @ApiProperty({ description: 'HACCP procedure, cleaning validation, …' })
  evidence: string;
}

export class ValidateRecipeDto {
  @IsUUID() @ApiProperty() recipeVersionId: string;
  @IsInt()
  @Min(1)
  @Max(240)
  @ApiProperty({ description: 'Validated hours from end of production to latest consumption.' })
  validatedHoldingHours: number;
  @IsString() @MinLength(3) @MaxLength(500) @ApiProperty() evidence: string;
}

// ── Reference data ────────────────────────────────────────────────────────────

export class MealSlotDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty() mealCategory: string;
  @ApiProperty() sortOrder: number;
}

export class ProgramDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty() description: string;
  @ApiProperty({ description: 'Planned share of energy; the three add up to 100' })
  proteinPercent: number;
  @ApiProperty() carbsPercent: number;
  @ApiProperty() fatPercent: number;
  @ApiProperty({ description: 'Default meals only ever come from this program' })
  isStrict: boolean;
  @ApiProperty({ enum: PRICE_GROUPS, description: 'Which prices this diet pays (ADR 040)' })
  priceGroup: TPriceGroup;
  @ApiProperty() sortOrder: number;
  @ApiProperty() isActive: boolean;
}

export class CreateProgramDto {
  @IsString()
  @Matches(/^[A-Z][A-Z0-9_]{1,39}$/)
  @ApiProperty({ example: 'VEGETARIAN' })
  code: string;
  @IsString() @MinLength(2) @MaxLength(80) @ApiProperty() name: string;
  @IsString() @MaxLength(500) @ApiProperty() description: string;
  @IsOptional() @IsInt() @ApiPropertyOptional() sortOrder?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) @ApiPropertyOptional() proteinPercent?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) @ApiPropertyOptional() carbsPercent?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) @ApiPropertyOptional() fatPercent?: number;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() isStrict?: boolean;
  @IsOptional()
  @IsIn(PRICE_GROUPS)
  @ApiPropertyOptional({ enum: PRICE_GROUPS })
  priceGroup?: TPriceGroup;
}

export class UpdateProgramDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) @ApiPropertyOptional() name?: string;
  @IsOptional() @IsString() @MaxLength(500) @ApiPropertyOptional() description?: string;
  @IsOptional() @IsInt() @ApiPropertyOptional() sortOrder?: number;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() isActive?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(100) @ApiPropertyOptional() proteinPercent?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) @ApiPropertyOptional() carbsPercent?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) @ApiPropertyOptional() fatPercent?: number;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() isStrict?: boolean;
  @IsOptional()
  @IsIn(PRICE_GROUPS)
  @ApiPropertyOptional({ enum: PRICE_GROUPS })
  priceGroup?: TPriceGroup;
}

// ── Menu rotations (admin, ADR 025) ──────────────────────────────────────────

export class CreateMenuCycleDto {
  @IsUUID() @ApiProperty() kitchenId: string;
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  @ApiPropertyOptional({ description: 'Days to start with (default 1)' })
  lengthDays?: number;
}

export class UpdateMenuCycleDto {
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
}

export class CopyMenuCycleDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) @ApiPropertyOptional() name?: string;
}

export class AddMenuDayDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ description: 'Copy the meals of this day of the same menu' })
  copyFromDayId?: string;
}

export class PublishMenuDto {
  @DateField('Date served by rotation day 1 (today or later)') startDate: string;
  @IsOptional()
  @Matches(LOCAL_DATE)
  @ApiPropertyOptional({ description: 'Last date (inclusive); omit to repeat until replaced' })
  endDate?: string;
}

export class MenuCycleSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty() kitchenId: string;
  @ApiProperty() kitchenName: string;
  @ApiProperty() name: string;
  @ApiProperty({ description: 'Days in one turn of the rotation' }) lengthDays: number;
  @ApiProperty({ type: String, nullable: true }) startDate: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Null = repeats until replaced' })
  endDate: string | null;
  @ApiProperty({ enum: MENU_STATUSES }) status: string;
  @ApiProperty() optionCount: number;
  @ApiProperty({ type: String, nullable: true }) publishedAt: string | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Rotation day served today' })
  todayDayIndex: number | null;
}

export class AllergenSetDto {
  @ApiProperty({ type: [String] }) contains: string[];
  @ApiProperty({ type: [String] }) mayContain: string[];
  @ApiProperty({ type: [String] }) crossContact: string[];
}

export class MenuOptionItemAdminDto {
  @ApiProperty() recipeVersionId: string;
  @ApiProperty() recipeId: string;
  @ApiProperty() recipeName: string;
  @ApiProperty() recipeVersion: number;
  @ApiProperty() versionStatus: string;
  @ApiProperty() mealCategory: string;
  @ApiProperty({ type: String, nullable: true }) illustration: string | null;
  @ApiProperty({ type: String, nullable: true }) svgMarkup: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Path of the photo on the API host (/media/meals/…)',
  })
  photoPath: string | null;
  @ApiProperty({ enum: PORTION_TIERS, isArray: true }) tiers: string[];
}

export class MenuOptionAdminDto {
  @ApiProperty() id: string;
  @ApiProperty() mealSlotId: string;
  @ApiProperty({ type: String, nullable: true, description: 'Custom name; null = recipe names' })
  name: string | null;
  @ApiProperty() displayName: string;
  @ApiProperty({ type: [MenuOptionItemAdminDto] }) items: MenuOptionItemAdminDto[];
  @ApiProperty({ enum: PORTION_TIERS, isArray: true }) portionTiers: string[];
  @ApiProperty() priceSupplement: string;
  @ApiProperty() defaultPriority: number;
  @ApiProperty({ type: Number, nullable: true }) capacityLimit: number | null;
  @ApiProperty({ type: [String] }) programIds: string[];
  @ApiProperty({ type: AllergenSetDto, nullable: true }) allergens: AllergenSetDto | null;
  @ApiProperty({ type: Number, nullable: true }) holdingHours: number | null;
  @ApiProperty({ enum: DELIVERY_MODES, isArray: true }) compatibleModes: string[];
}

export class MenuDayAdminDto {
  @ApiProperty() id: string;
  @ApiProperty() dayIndex: number;
  @ApiProperty() isAvailable: boolean;
  @ApiProperty({ type: String, nullable: true }) note: string | null;
  @ApiProperty({ type: [String], description: 'Next dates this day is served (published menus)' })
  upcomingDates: string[];
  @ApiProperty({ type: [MenuOptionAdminDto] }) options: MenuOptionAdminDto[];
}

export class MenuCheckItemDto {
  @ApiProperty() code: string;
  @ApiProperty() message: string;
  @ApiPropertyOptional({ description: 'Rotation day (1 … N)' }) dayIndex?: number;
  @ApiPropertyOptional() slot?: string;
}

export class PublishCheckDto {
  @ApiProperty() canPublish: boolean;
  @ApiProperty({ type: [MenuCheckItemDto] }) errors: MenuCheckItemDto[];
  @ApiProperty({ type: [MenuCheckItemDto] }) warnings: MenuCheckItemDto[];
}

export class MenuCycleDetailDto extends MenuCycleSummaryDto {
  @ApiProperty({ type: [MenuDayAdminDto] }) days: MenuDayAdminDto[];
  @ApiProperty({ type: PublishCheckDto }) check: PublishCheckDto;
}

export class AddMenuOptionDto {
  @IsUUID() @ApiProperty() menuDayId: string;
  @IsUUID() @ApiProperty() mealSlotId: string;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @IsUUID('4', { each: true })
  @ApiProperty({ type: [String], description: 'Approved recipe versions served together' })
  recipeVersionIds: string[];
  @IsOptional()
  @IsString()
  @MaxLength(160)
  @ApiPropertyOptional({ type: String, nullable: true })
  name?: string | null;
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsIn(PORTION_TIERS, { each: true })
  @ApiPropertyOptional({
    enum: PORTION_TIERS,
    isArray: true,
    description: 'Default: tiers every recipe has',
  })
  portionTiers?: (typeof PORTION_TIERS)[number][];
  @OptionalDecimalField(MONEY, '0.00', 'Gross RSD per portion') priceSupplement?: string;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  @ApiPropertyOptional({ description: "Default: after the slot's existing options" })
  defaultPriority?: number;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('4', { each: true })
  @ApiPropertyOptional({ type: [String] })
  programIds?: string[];
}

export class UpdateMenuOptionDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ description: 'Move to another day' })
  menuDayId?: string;
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ description: 'Move to another meal slot' })
  mealSlotId?: string;
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @IsUUID('4', { each: true })
  @ApiPropertyOptional({ type: [String] })
  recipeVersionIds?: string[];
  @IsOptional()
  @IsString()
  @MaxLength(160)
  @ApiPropertyOptional({ type: String, nullable: true })
  name?: string | null;
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsIn(PORTION_TIERS, { each: true })
  @ApiPropertyOptional({ enum: PORTION_TIERS, isArray: true })
  portionTiers?: (typeof PORTION_TIERS)[number][];
  @OptionalDecimalField(MONEY, '0.00') priceSupplement?: string;
  @IsOptional() @IsInt() @Min(0) @Max(1000) @ApiPropertyOptional() defaultPriority?: number;
  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ type: Number, nullable: true })
  capacityLimit?: number | null;
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  @ApiPropertyOptional({ type: [String] })
  programIds?: string[];
}

export class SetDayAvailabilityDto {
  @IsBoolean() @ApiProperty() isAvailable: boolean;
}

export class MenuRecipeOptionDto {
  @ApiProperty() recipeVersionId: string;
  @ApiProperty() recipeId: string;
  @ApiProperty() recipeName: string;
  @ApiProperty() version: number;
  @ApiProperty() mealCategory: string;
  @ApiProperty({ type: String, nullable: true }) illustration: string | null;
  @ApiProperty({ type: String, nullable: true }) svgMarkup: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Path of the photo on the API host (/media/meals/…)',
  })
  photoPath: string | null;
  @ApiProperty({ enum: PORTION_TIERS, isArray: true }) tiers: string[];
  @ApiProperty({ type: Number, nullable: true }) holdingHours: number | null;
  @ApiProperty({ type: AllergenSetDto, nullable: true }) allergens: AllergenSetDto | null;
}

// ── Public and customer menu ─────────────────────────────────────────────────

export class MenuNutrientDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty() unit: string;
  @ApiProperty() amount: string;
}

export class EligibilityReasonDto {
  @ApiProperty() code: string;
  @ApiProperty({ description: 'Serbian explanation for customers' }) message: string;
}

export class OptionEligibilityDto {
  @ApiProperty({ enum: OPTION_STATUSES }) status: (typeof OPTION_STATUSES)[number];
  @ApiProperty({ type: [EligibilityReasonDto] }) reasons: EligibilityReasonDto[];
}

export class ProfileSafetyDto {
  @ApiProperty({ enum: PROFILE_STATUSES }) status: (typeof PROFILE_STATUSES)[number];
  @ApiProperty({ type: [EligibilityReasonDto] }) reasons: EligibilityReasonDto[];
}

export class AllergenLabelDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
}

export class MenuOptionItemDto {
  @ApiProperty() recipeSlug: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) illustration: string | null;
  @ApiProperty({ type: String, nullable: true }) svgMarkup: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Path of the photo on the API host (/media/meals/…)',
  })
  photoPath: string | null;
  @ApiProperty({ type: String, nullable: true }) finishedWeightGrams: string | null;
}

export class MenuOptionDto {
  @ApiProperty() optionId: string;
  @ApiProperty({ description: 'First recipe (see items for combined meals)' }) recipeSlug: string;
  @ApiProperty({ description: 'Recipe names joined with " + " unless named by staff' })
  name: string;
  @ApiProperty({ type: String, nullable: true, description: 'English name (website)' })
  nameEn: string | null;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ type: [MenuOptionItemDto], description: 'Recipes served together' })
  items: MenuOptionItemDto[];
  @ApiProperty({ type: String, nullable: true }) illustration: string | null;
  @ApiProperty({ type: String, nullable: true }) svgMarkup: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Path of the photo on the API host (/media/meals/…)',
  })
  photoPath: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Photo author and licence' })
  photoCredit: string | null;
  @ApiProperty({ description: "Tagged with the customer's program (preferred default)" })
  inProgram: boolean;
  @ApiProperty({ type: [String], description: 'Programs that offer it; empty = every program' })
  programIds: string[];
  @ApiProperty({ enum: PORTION_TIERS, isArray: true }) portionTiers: string[];
  @ApiProperty() priceSupplement: string;
  @ApiProperty({ type: [AllergenLabelDto] }) contains: AllergenLabelDto[];
  @ApiProperty({ type: [AllergenLabelDto] }) mayContain: AllergenLabelDto[];
  @ApiProperty({ type: [AllergenLabelDto] }) crossContact: AllergenLabelDto[];
  @ApiProperty() allergenDataComplete: boolean;
  @ApiProperty({ type: [MenuNutrientDto] }) nutrition: MenuNutrientDto[];
  @ApiProperty() nutritionIsEstimate: boolean;
  @ApiProperty({ type: String, nullable: true }) finishedWeightGrams: string | null;
  @ApiProperty({ type: String, nullable: true }) storageInstructions: string | null;
  @ApiProperty({ type: String, nullable: true }) reheatingInstructions: string | null;
  @ApiProperty({ type: OptionEligibilityDto, nullable: true })
  eligibility: OptionEligibilityDto | null;
}

export class MenuSlotDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty() mealCategory: string;
  @ApiProperty({ description: 'Dishes a day includes (2 = both snacks from one list, ADR 041)' })
  choose: number;
  @ApiProperty({ type: [MenuOptionDto] }) options: MenuOptionDto[];
}

export class MenuDayDto {
  @ApiProperty() date: string;
  @ApiProperty({ type: [MenuSlotDto] }) slots: MenuSlotDto[];
}

export class PublicMenuDto {
  @ApiProperty() cityName: string;
  @ApiProperty() from: string;
  @ApiProperty() to: string;
  @ApiProperty({ type: [MenuDayDto] }) days: MenuDayDto[];
}

export class CustomerMenuDto {
  @ApiProperty({ description: 'False when no serviceable address or kitchen is known yet.' })
  available: boolean;
  @ApiProperty({ type: String, nullable: true }) message: string | null;
  @ApiProperty() from: string;
  @ApiProperty() to: string;
  @ApiProperty({ enum: DELIVERY_MODES, nullable: true, type: String }) deliveryMode: string | null;
  @ApiProperty({ type: ProfileSafetyDto, nullable: true }) profileSafety: ProfileSafetyDto | null;
  @ApiProperty({ type: [MenuDayDto] }) days: MenuDayDto[];
}

export class MenuRangeQueryDto {
  @IsOptional() @Matches(LOCAL_DATE) @ApiPropertyOptional({ example: '2026-11-30' }) from?: string;
  @IsOptional() @Matches(LOCAL_DATE) @ApiPropertyOptional({ example: '2026-12-13' }) to?: string;
}

export class PublicMenuQueryDto extends MenuRangeQueryDto {
  @IsString() @MaxLength(64) @ApiProperty({ example: 'kragujevac' }) city: string;
}
