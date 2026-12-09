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
  ALLERGEN_RELATIONS,
  CANONICAL_UNITS,
  DecimalField,
  FACTOR,
  MEASURE_UNITS,
  NUTRITION_BASES,
  OptionalDecimalField,
  QUANTITY,
} from './common.js';

export class IngredientQueryDto extends PageQueryDto {
  @IsOptional() @IsString() @MaxLength(120) @ApiPropertyOptional() search?: string;
  @IsOptional() @IsUUID() @ApiPropertyOptional() categoryId?: string;
  @IsOptional()
  @IsIn(['true', 'false'])
  @ApiPropertyOptional({ enum: ['true', 'false'] })
  active?: 'true' | 'false';
  @IsOptional()
  @IsIn(['true'])
  @ApiPropertyOptional({
    enum: ['true'],
    description: 'Only ingredients whose allergens nobody reviewed',
  })
  allergensUnreviewed?: 'true';
}

export class CreateIngredientDto {
  @IsString()
  @Matches(/^[A-Z0-9][A-Z0-9-]{1,39}$/, { message: 'Šifra: velika slova, cifre i crtica.' })
  @ApiProperty({ example: 'MEAT-CHICKEN-BREAST' })
  sku: string;

  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty({ example: 'Pileći file' }) name: string;
  @IsUUID() @ApiProperty() categoryId: string;
  @IsIn(CANONICAL_UNITS)
  @ApiProperty({ enum: CANONICAL_UNITS })
  canonicalUnit: (typeof CANONICAL_UNITS)[number];
  @OptionalDecimalField(QUANTITY, '0.9100', 'Measured g/ml') densityGPerMl?: string | null;
  @OptionalDecimalField(QUANTITY, '60.00', 'Measured g per piece') pieceWeightG?: string | null;
  @OptionalDecimalField(FACTOR, '1.0000', '0 < yield ≤ 1') defaultEdibleYield?: string;
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  @ApiPropertyOptional({ type: [String] })
  aliases?: string[];
  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z][a-zA-Z0-9]{1,39}$/)
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Built-in picture key' })
  illustration?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(60_000)
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Uploaded SVG (validated; wins over the built-in picture)',
  })
  svgMarkup?: string | null;
  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ description: 'Picture tile in "foods I do not eat"' })
  showInOnboarding?: boolean;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10_000)
  @ApiPropertyOptional()
  onboardingSortOrder?: number;
}

export class UpdateIngredientDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) @ApiPropertyOptional() name?: string;
  @IsOptional() @IsUUID() @ApiPropertyOptional() categoryId?: string;
  @IsOptional()
  @IsIn(CANONICAL_UNITS)
  @ApiPropertyOptional({ enum: CANONICAL_UNITS })
  canonicalUnit?: (typeof CANONICAL_UNITS)[number];
  @OptionalDecimalField(QUANTITY, '0.9100') densityGPerMl?: string | null;
  @OptionalDecimalField(QUANTITY, '60.00') pieceWeightG?: string | null;
  @OptionalDecimalField(FACTOR, '1.0000') defaultEdibleYield?: string;
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() isActive?: boolean;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  @ApiPropertyOptional({ type: [String] })
  aliases?: string[];
  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z][a-zA-Z0-9]{1,39}$/)
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Built-in picture key' })
  illustration?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(60_000)
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Uploaded SVG (validated; wins over the built-in picture)',
  })
  svgMarkup?: string | null;
  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ description: 'Picture tile in "foods I do not eat"' })
  showInOnboarding?: boolean;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10_000)
  @ApiPropertyOptional()
  onboardingSortOrder?: number;
}

export class AllergenLinkInputDto {
  @IsString() @MaxLength(32) @ApiProperty({ example: 'MILK' }) allergenCode: string;
  @IsIn(ALLERGEN_RELATIONS)
  @ApiProperty({ enum: ALLERGEN_RELATIONS })
  relation: (typeof ALLERGEN_RELATIONS)[number];
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @ApiPropertyOptional({ type: String, nullable: true })
  evidence?: string | null;
}

export class SetIngredientAllergensDto {
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => AllergenLinkInputDto)
  @ApiProperty({ type: [AllergenLinkInputDto] })
  items: AllergenLinkInputDto[];

  @IsString()
  @MinLength(3)
  @MaxLength(500)
  @ApiProperty({ description: 'Recorded in the audit log.' })
  reason: string;

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({
    description: 'Required with an empty list: staff confirm the ingredient has no allergens.',
  })
  confirmNone?: boolean;
}

export class NutrientAmountInputDto {
  @IsString() @MaxLength(32) @ApiProperty({ example: 'PROTEIN' }) code: string;
  @DecimalField(QUANTITY, '23.1000') amount: string;
}

export class SetIngredientNutritionDto {
  @IsIn(NUTRITION_BASES)
  @ApiProperty({ enum: NUTRITION_BASES })
  basis: (typeof NUTRITION_BASES)[number];
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  @ApiProperty({ example: 'USDA FoodData Central' })
  source: string;
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @ApiPropertyOptional({ type: String, nullable: true })
  sourceReference?: string | null;
  @IsBoolean()
  @ApiProperty({ description: 'False only for laboratory results.' })
  isEstimate: boolean;
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => NutrientAmountInputDto)
  @ApiProperty({ type: [NutrientAmountInputDto] })
  values: NutrientAmountInputDto[];
}

export class PriceDto {
  @ApiProperty() id: string;
  @ApiProperty({ example: '850.00' }) amount: string;
  @ApiProperty({ example: '10.00' }) vatRatePercent: string;
  @ApiProperty() validFrom: string;
  @ApiProperty({ type: String, nullable: true }) validTo: string | null;
  @ApiProperty({ type: String, nullable: true }) sourceDocument: string | null;
  @ApiProperty() createdAt: string;
}

export class IngredientOfferDto {
  @ApiProperty() id: string;
  @ApiProperty() supplierId: string;
  @ApiProperty() supplierName: string;
  @ApiProperty({ type: String, nullable: true }) supplierSku: string | null;
  @ApiProperty() packQuantity: string;
  @ApiProperty({ enum: MEASURE_UNITS }) packUnit: (typeof MEASURE_UNITS)[number];
  @ApiProperty() isPreferred: boolean;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: PriceDto, nullable: true }) currentPrice: PriceDto | null;
  @ApiProperty({ type: String, nullable: true, description: 'RSD per canonical unit, excl. VAT' })
  unitCost: string | null;
  @ApiProperty({ type: String, nullable: true, description: "This supplier's edible share" })
  edibleYield: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'RSD per edible canonical unit (unit cost ÷ yield)',
  })
  edibleUnitCost: string | null;
  @ApiProperty({ description: 'The offer recipe costs use right now' }) isUsedForCost: boolean;
}

export class IngredientAllergenDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty({ enum: ALLERGEN_RELATIONS }) relation: (typeof ALLERGEN_RELATIONS)[number];
  @ApiProperty({ type: String, nullable: true }) evidence: string | null;
  @ApiProperty({ type: String, nullable: true }) verifiedAt: string | null;
}

export class NutrientValueDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty() unit: string;
  @ApiProperty() amount: string;
}

export class IngredientNutritionDto {
  @ApiProperty() version: number;
  @ApiProperty({ enum: NUTRITION_BASES }) basis: (typeof NUTRITION_BASES)[number];
  @ApiProperty() source: string;
  @ApiProperty({ type: String, nullable: true }) sourceReference: string | null;
  @ApiProperty() isEstimate: boolean;
  @ApiProperty() createdAt: string;
  @ApiProperty({ type: [NutrientValueDto] }) values: NutrientValueDto[];
}

export class IngredientSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty() sku: string;
  @ApiProperty() name: string;
  @ApiProperty() categoryId: string;
  @ApiProperty() categoryName: string;
  @ApiProperty({ enum: CANONICAL_UNITS }) canonicalUnit: (typeof CANONICAL_UNITS)[number];
  @ApiProperty({ type: String, nullable: true }) illustration: string | null;
  @ApiProperty({ type: String, nullable: true }) svgMarkup: string | null;
  @ApiProperty() showInOnboarding: boolean;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: [String] }) allergenCodes: string[];
  @ApiProperty() hasNutrition: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Effective now, RSD per canonical unit',
  })
  unitCost: string | null;
  @ApiProperty({ type: String, nullable: true }) costSupplier: string | null;
  @ApiProperty() offerCount: number;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'When staff last saved the allergen list; null = never reviewed',
  })
  allergensReviewedAt: string | null;
}

export class IngredientPageDto {
  @ApiProperty({ type: [IngredientSummaryDto] }) items: IngredientSummaryDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() pageSize: number;
}

export class IngredientDetailDto extends IngredientSummaryDto {
  @ApiProperty({ type: String, nullable: true }) densityGPerMl: string | null;
  @ApiProperty({ type: String, nullable: true }) pieceWeightG: string | null;
  @ApiProperty() defaultEdibleYield: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ type: [String] }) aliases: string[];
  @ApiProperty({ type: [IngredientAllergenDto] }) allergens: IngredientAllergenDto[];
  @ApiProperty({ type: IngredientNutritionDto, nullable: true })
  nutrition: IngredientNutritionDto | null;
  @ApiProperty({ type: [IngredientOfferDto] }) offers: IngredientOfferDto[];
  @ApiProperty({ description: 'Recipe versions using this ingredient' }) recipeUsage: number;
  @ApiProperty() onboardingSortOrder: number;
}

export class IngredientDeleteResultDto {
  @ApiProperty({
    enum: ['DELETED', 'ARCHIVED'],
    description: 'ARCHIVED: history (stock, orders, prices) still references it, so it is hidden',
  })
  outcome: 'DELETED' | 'ARCHIVED';
}

// ── Categories (ADR 023) ──────────────────────────────────────────────────────

export class SaveIngredientCategoryDto {
  @IsString() @MinLength(2) @MaxLength(80) @ApiProperty({ example: 'Meso i riba' }) name: string;
  @IsOptional()
  @IsString()
  @MaxLength(300)
  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10_000)
  @ApiPropertyOptional()
  sortOrder?: number;
}

export class DeleteIngredientCategoryQueryDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ description: 'Move the ingredients here first (required if any)' })
  moveToId?: string;
}

export class IngredientCategoryDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty() sortOrder: number;
  @ApiProperty({ description: 'Ingredients in it (not deleted)' }) ingredientCount: number;
}

export class AllergenDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty() regulatoryRef: string;
  @ApiProperty() ingredientCount: number;
}

export class NutrientDefinitionDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty() unit: string;
  @ApiProperty() decimals: number;
}

export class IngredientOptionDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() sku: string;
  @ApiProperty({ enum: CANONICAL_UNITS }) canonicalUnit: (typeof CANONICAL_UNITS)[number];
  @ApiProperty() hasDensity: boolean;
  @ApiProperty() hasPieceWeight: boolean;
  @ApiProperty() categoryName: string;
  @ApiProperty({ type: String, nullable: true }) illustration: string | null;
  @ApiProperty({ type: String, nullable: true }) svgMarkup: string | null;
}
