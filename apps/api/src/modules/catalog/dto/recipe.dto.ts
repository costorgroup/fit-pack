import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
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
  ValidateNested,
} from 'class-validator';
import { PageQueryDto } from '../../admin/dto/admin.dto.js';
import {
  DecimalField,
  FACTOR,
  MEAL_CATEGORIES,
  MEASURE_UNITS,
  OptionalDecimalField,
  PORTION_TIERS,
  QUANTITY,
  VERSION_STATUSES,
} from './common.js';
import { NutrientValueDto } from './ingredient.dto.js';

type TMealCategory = (typeof MEAL_CATEGORIES)[number];
type TStatus = (typeof VERSION_STATUSES)[number];
type TTier = (typeof PORTION_TIERS)[number];

export class RecipeQueryDto extends PageQueryDto {
  @IsOptional() @IsString() @MaxLength(120) @ApiPropertyOptional() search?: string;
  @IsOptional()
  @IsIn(MEAL_CATEGORIES)
  @ApiPropertyOptional({ enum: MEAL_CATEGORIES })
  mealCategory?: TMealCategory;
}

export class CreateRecipeDto {
  @IsString() @MinLength(2) @MaxLength(160) @ApiProperty() name: string;
  @IsOptional()
  @IsString()
  @MaxLength(160)
  @ApiPropertyOptional({ type: String, nullable: true, description: 'English name (website)' })
  nameEn?: string | null;
  @IsIn(MEAL_CATEGORIES) @ApiProperty({ enum: MEAL_CATEGORIES }) mealCategory: TMealCategory;
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  @MaxLength(120)
  @ApiPropertyOptional({ description: 'Defaults to a slug of the name' })
  slug?: string;
  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z][a-zA-Z0-9]{1,39}$/)
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Built-in picture key' })
  illustration?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(60_000)
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Uploaded SVG (wins)' })
  svgMarkup?: string | null;
}

export class UpdateRecipeDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(160) @ApiPropertyOptional() name?: string;
  @IsOptional()
  @IsString()
  @MaxLength(160)
  @ApiPropertyOptional({ type: String, nullable: true, description: 'English name (website)' })
  nameEn?: string | null;
  @IsOptional()
  @IsIn(MEAL_CATEGORIES)
  @ApiPropertyOptional({ enum: MEAL_CATEGORIES })
  mealCategory?: TMealCategory;
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;
  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z][a-zA-Z0-9]{1,39}$/)
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Built-in picture key' })
  illustration?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(60_000)
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Uploaded SVG (wins)' })
  svgMarkup?: string | null;
}

export class RecipeLineInputDto {
  @IsOptional() @IsUUID() @ApiPropertyOptional({ type: String, nullable: true }) ingredientId?:
    | string
    | null;
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Approved version' })
  subRecipeVersionId?: string | null;
  @DecimalField(QUANTITY, '150.0000') quantity: string;
  @IsIn(MEASURE_UNITS) @ApiProperty({ enum: MEASURE_UNITS }) unit: (typeof MEASURE_UNITS)[number];
  @OptionalDecimalField(FACTOR, '0.9000') edibleYield?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(60)
  @ApiPropertyOptional({ type: String, nullable: true })
  stage?: string | null;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() isOptional?: boolean;
  @IsOptional()
  @IsString()
  @MaxLength(300)
  @ApiPropertyOptional({ type: String, nullable: true })
  notes?: string | null;
}

export class RecipeStepInputDto {
  @IsString() @MinLength(2) @MaxLength(2000) @ApiProperty() instruction: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1440)
  @ApiPropertyOptional({ type: Number, nullable: true })
  durationMinutes?: number | null;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(-40)
  @Max(300)
  @ApiPropertyOptional({ type: Number, nullable: true })
  temperatureC?: number | null;
  @IsOptional()
  @IsString()
  @MaxLength(300)
  @ApiPropertyOptional({ type: String, nullable: true })
  qualityCheck?: string | null;
}

export class PackagingRequirementInputDto {
  @IsUUID() @ApiProperty() packagingSkuId: string;
  @DecimalField(QUANTITY, '1.0000') quantity: string;
}

export class PortionInputDto {
  @IsIn(PORTION_TIERS) @ApiProperty({ enum: PORTION_TIERS }) tier: TTier;
  @DecimalField(FACTOR, '1.0000') multiplier: string;
  @OptionalDecimalField(QUANTITY, '420.00') finishedWeightGrams?: string | null;
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => PackagingRequirementInputDto)
  @ApiProperty({ type: [PackagingRequirementInputDto] })
  packaging: PackagingRequirementInputDto[];
}

export class SaveDraftDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(1000) @ApiProperty() plannedServingCount: number;
  @DecimalField(FACTOR, '0.8500', 'Cooked ÷ edible raw weight') yieldFactor: string;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1440)
  @ApiPropertyOptional({ type: Number, nullable: true })
  prepMinutes?: number | null;
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @ApiPropertyOptional({ type: String, nullable: true })
  equipment?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @ApiPropertyOptional({ type: String, nullable: true })
  storageInstructions?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @ApiPropertyOptional({ type: String, nullable: true })
  reheatingInstructions?: string | null;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(720)
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Only after a validated process',
  })
  validatedShelfLifeHours?: number | null;
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @ApiPropertyOptional({ type: String, nullable: true })
  productionNotes?: string | null;
  @IsArray()
  @ArrayMaxSize(80)
  @ValidateNested({ each: true })
  @Type(() => RecipeLineInputDto)
  @ApiProperty({ type: [RecipeLineInputDto] })
  lines: RecipeLineInputDto[];
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => RecipeStepInputDto)
  @ApiProperty({ type: [RecipeStepInputDto] })
  steps: RecipeStepInputDto[];
  @IsArray()
  @ArrayMaxSize(2)
  @ValidateNested({ each: true })
  @Type(() => PortionInputDto)
  @ApiProperty({ type: [PortionInputDto] })
  portions: PortionInputDto[];
}

export class ApprovalChecksDto {
  @IsBoolean() @ApiProperty() allergensReviewed: boolean;
  @IsBoolean() @ApiProperty() nutritionReviewed: boolean;
  @IsBoolean() @ApiProperty() packagingReviewed: boolean;
  @IsBoolean() @ApiProperty() foodSafetyReviewed: boolean;
}

export class ApproveVersionDto {
  @ValidateNested()
  @Type(() => ApprovalChecksDto)
  @ApiProperty({ type: ApprovalChecksDto })
  checks: ApprovalChecksDto;
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @ApiPropertyOptional({ type: String, nullable: true })
  note?: string | null;
}

export class VersionSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty() version: number;
  @ApiProperty({ enum: VERSION_STATUSES }) status: TStatus;
  @ApiProperty() createdAt: string;
  @ApiProperty({ type: String, nullable: true }) submittedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) approvedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) retiredAt: string | null;
}

export class RecipeSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: MEAL_CATEGORIES }) mealCategory: TMealCategory;
  @ApiProperty({ type: String, nullable: true }) illustration: string | null;
  @ApiProperty({ type: String, nullable: true }) svgMarkup: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Path of the photo on the API host (/media/meals/…)',
  })
  photoPath: string | null;
  @ApiProperty({ description: 'Ingredients and sub-recipes in the latest version' })
  lineCount: number;
  @ApiProperty({ description: 'Steps in the latest version' }) stepCount: number;
  @ApiProperty({ type: VersionSummaryDto, nullable: true })
  approvedVersion: VersionSummaryDto | null;
  @ApiProperty({ type: VersionSummaryDto }) latestVersion: VersionSummaryDto;
  @ApiProperty({ type: String, nullable: true, description: 'Approved STANDARD portion snapshot' })
  approvedMaterialCost: string | null;
  @ApiProperty() updatedAt: string;
}

export class RecipePageDto {
  @ApiProperty({ type: [RecipeSummaryDto] }) items: RecipeSummaryDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() pageSize: number;
}

export class RecipeDetailDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) nameEn: string | null;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ enum: MEAL_CATEGORIES }) mealCategory: TMealCategory;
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
  @ApiProperty({ description: 'Only drafts so far: the whole recipe can be deleted' })
  canDelete: boolean;
  @ApiProperty({ type: [VersionSummaryDto] }) versions: VersionSummaryDto[];
}

export class RecipeLineDto {
  @ApiProperty() id: string;
  @ApiProperty() sortOrder: number;
  @ApiProperty({ type: String, nullable: true }) ingredientId: string | null;
  @ApiProperty({ type: String, nullable: true }) ingredientName: string | null;
  @ApiProperty({ type: String, nullable: true }) ingredientSku: string | null;
  @ApiProperty({ type: String, nullable: true }) canonicalUnit: string | null;
  @ApiProperty({ type: String, nullable: true }) subRecipeVersionId: string | null;
  @ApiProperty({ type: String, nullable: true }) subRecipeName: string | null;
  @ApiProperty({ type: Number, nullable: true }) subRecipeVersion: number | null;
  @ApiProperty({ type: String, nullable: true, description: 'Ingredient or sub-recipe picture' })
  illustration: string | null;
  @ApiProperty({ type: String, nullable: true }) svgMarkup: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Ingredient default yield' })
  defaultEdibleYield: string | null;
  @ApiProperty() quantity: string;
  @ApiProperty({ enum: MEASURE_UNITS }) unit: (typeof MEASURE_UNITS)[number];
  @ApiProperty({ type: String, nullable: true }) edibleYield: string | null;
  @ApiProperty({ type: String, nullable: true }) stage: string | null;
  @ApiProperty() isOptional: boolean;
  @ApiProperty({ type: String, nullable: true }) notes: string | null;
}

export class RecipeStepDto {
  @ApiProperty() sequence: number;
  @ApiProperty() instruction: string;
  @ApiProperty({ type: Number, nullable: true }) durationMinutes: number | null;
  @ApiProperty({ type: Number, nullable: true }) temperatureC: number | null;
  @ApiProperty({ type: String, nullable: true }) qualityCheck: string | null;
}

export class PortionPackagingDto {
  @ApiProperty() packagingSkuId: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty() quantity: string;
}

export class RecipePortionDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: PORTION_TIERS }) tier: TTier;
  @ApiProperty() multiplier: string;
  @ApiProperty({ type: String, nullable: true }) finishedWeightGrams: string | null;
  @ApiProperty({ type: [PortionPackagingDto] }) packaging: PortionPackagingDto[];
}

export class CostSnapshotDto {
  @ApiProperty() portionId: string;
  @ApiProperty({ enum: PORTION_TIERS }) tier: TTier;
  @ApiProperty() asOf: string;
  @ApiProperty() foodCost: string;
  @ApiProperty() packagingCost: string;
  @ApiProperty() materialCost: string;
}

export class AllergenSnapshotDto {
  @ApiProperty({ type: [String] }) contains: string[];
  @ApiProperty({ type: [String] }) mayContain: string[];
  @ApiProperty({ type: [String] }) crossContact: string[];
  @ApiProperty() createdAt: string;
}

export class RecipeVersionDto {
  @ApiProperty() id: string;
  @ApiProperty() recipeId: string;
  @ApiProperty() recipeName: string;
  @ApiProperty() recipeSlug: string;
  @ApiProperty({ type: String, nullable: true }) recipeNameEn: string | null;
  @ApiProperty({ type: String, nullable: true }) recipeDescription: string | null;
  @ApiProperty({ type: String, nullable: true }) recipeIllustration: string | null;
  @ApiProperty({ type: String, nullable: true }) recipeSvgMarkup: string | null;
  @ApiProperty({ description: 'Other versions exist, so this draft can be discarded' })
  canDiscard: boolean;
  @ApiProperty({ enum: MEAL_CATEGORIES }) mealCategory: TMealCategory;
  @ApiProperty() version: number;
  @ApiProperty({ enum: VERSION_STATUSES }) status: TStatus;
  @ApiProperty() plannedServingCount: number;
  @ApiProperty() yieldFactor: string;
  @ApiProperty({ type: Number, nullable: true }) prepMinutes: number | null;
  @ApiProperty({ type: String, nullable: true }) equipment: string | null;
  @ApiProperty({ type: String, nullable: true }) storageInstructions: string | null;
  @ApiProperty({ type: String, nullable: true }) reheatingInstructions: string | null;
  @ApiProperty({ type: Number, nullable: true }) validatedShelfLifeHours: number | null;
  @ApiProperty({ type: String, nullable: true }) productionNotes: string | null;
  @ApiProperty({ type: String, nullable: true }) submittedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) approvedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) approvalNote: string | null;
  @ApiProperty({ type: [RecipeLineDto] }) lines: RecipeLineDto[];
  @ApiProperty({ type: [RecipeStepDto] }) steps: RecipeStepDto[];
  @ApiProperty({ type: [RecipePortionDto] }) portions: RecipePortionDto[];
  @ApiProperty({ type: [CostSnapshotDto] }) costSnapshots: CostSnapshotDto[];
  @ApiProperty({ type: AllergenSnapshotDto, nullable: true })
  allergenSnapshot: AllergenSnapshotDto | null;
}

export class AnalysisIssueDto {
  @ApiProperty() code: string;
  @ApiPropertyOptional() lineId?: string;
  @ApiPropertyOptional() ingredient?: string;
  @ApiPropertyOptional() recipe?: string;
  @ApiPropertyOptional() missing?: string;
  @ApiPropertyOptional() portionTier?: string;
  @ApiPropertyOptional() packaging?: string;
}

export class CostLineDto {
  @ApiProperty() lineId: string;
  @ApiProperty({ enum: ['ingredient', 'subRecipe'] }) kind: 'ingredient' | 'subRecipe';
  @ApiProperty() name: string;
  @ApiProperty() quantity: string;
  @ApiProperty() unit: string;
  @ApiProperty({ type: String, nullable: true }) edibleYield: string | null;
  @ApiProperty({ type: String, nullable: true }) purchasedQuantity: string | null;
  @ApiProperty({ type: String, nullable: true }) canonicalUnit: string | null;
  @ApiProperty({ type: String, nullable: true }) unitCost: string | null;
  @ApiProperty({ type: String, nullable: true }) supplierName: string | null;
  @ApiProperty({ type: String, nullable: true }) offerId: string | null;
  @ApiProperty({ type: String, nullable: true }) priceId: string | null;
  @ApiProperty({ type: String, nullable: true }) cost: string | null;
}

export class PortionPackagingCostDto {
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty() quantity: string;
  @ApiProperty({ type: String, nullable: true }) unitAmount: string | null;
  @ApiProperty({ type: String, nullable: true }) cost: string | null;
}

export class PortionAnalysisDto {
  @ApiProperty() portionId: string;
  @ApiProperty({ enum: PORTION_TIERS }) tier: TTier;
  @ApiProperty() multiplier: string;
  @ApiProperty({ type: String, nullable: true }) finishedWeightGrams: string | null;
  @ApiProperty({ type: String, nullable: true }) foodCost: string | null;
  @ApiProperty({ type: String, nullable: true }) packagingCost: string | null;
  @ApiProperty({ type: String, nullable: true }) materialCost: string | null;
  @ApiProperty({ type: [PortionPackagingCostDto] }) packaging: PortionPackagingCostDto[];
  @ApiProperty({ type: [NutrientValueDto] }) nutrition: NutrientValueDto[];
}

export class AllergenSummaryDto {
  @ApiProperty({ type: [String] }) contains: string[];
  @ApiProperty({ type: [String] }) mayContain: string[];
  @ApiProperty({ type: [String] }) crossContact: string[];
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'array', items: { type: 'string' } },
  })
  sources: Record<string, string[]>;
  @ApiProperty({
    type: [String],
    description: 'Ingredients whose allergens nobody reviewed (blocks approval)',
  })
  unreviewed: string[];
}

export class RecipeAnalysisDto {
  @ApiProperty() versionId: string;
  @ApiProperty() asOf: string;
  @ApiProperty() costComplete: boolean;
  @ApiProperty() nutritionComplete: boolean;
  @ApiProperty() nutritionIsEstimate: boolean;
  @ApiProperty({ type: [AnalysisIssueDto] }) issues: AnalysisIssueDto[];
  @ApiProperty({ type: String, nullable: true }) batchFoodCost: string | null;
  @ApiProperty({ type: String, nullable: true }) finishedWeightGrams: string | null;
  @ApiProperty() plannedServingCount: number;
  @ApiProperty({ type: [CostLineDto] }) lines: CostLineDto[];
  @ApiProperty({ type: [PortionAnalysisDto] }) portions: PortionAnalysisDto[];
  @ApiProperty({ type: [NutrientValueDto] }) per100g: NutrientValueDto[];
  @ApiProperty({ type: AllergenSummaryDto }) allergens: AllergenSummaryDto;
}

export class SubRecipeOptionDto {
  @ApiProperty() versionId: string;
  @ApiProperty() recipeId: string;
  @ApiProperty() name: string;
  @ApiProperty() version: number;
  @ApiProperty({ enum: MEAL_CATEGORIES }) mealCategory: TMealCategory;
  @ApiProperty({ type: String, nullable: true }) illustration: string | null;
  @ApiProperty({ type: String, nullable: true }) svgMarkup: string | null;
}
