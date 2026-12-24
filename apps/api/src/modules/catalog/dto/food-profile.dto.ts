import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { EXCLUSION_REASONS } from './common.js';

export const ALLERGEN_DECLARATIONS = ['NONE', 'DECLARED', 'NEEDS_FOLLOW_UP'] as const;

export class ExclusionInputDto {
  @IsUUID() @ApiProperty() ingredientId: string;
  @IsIn(EXCLUSION_REASONS)
  @ApiProperty({ enum: EXCLUSION_REASONS })
  reason: (typeof EXCLUSION_REASONS)[number];
}

export class UpdateFoodProfileDto {
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(32, { each: true })
  @ApiProperty({ type: [String], description: 'Allergen codes (hard safety constraints)' })
  allergenCodes: string[];

  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ExclusionInputDto)
  @ApiProperty({ type: [ExclusionInputDto], description: 'Preferences, not safety constraints' })
  excludedIngredients: ExclusionInputDto[];

  @IsBoolean()
  @ApiProperty({ description: 'Required when any allergen is declared: confirms the policy text' })
  acceptAllergenPolicy: boolean;

  @IsOptional()
  @IsIn(ALLERGEN_DECLARATIONS)
  @ApiPropertyOptional({ enum: ALLERGEN_DECLARATIONS, description: 'Derived when omitted' })
  declaration?: (typeof ALLERGEN_DECLARATIONS)[number];
}

export class FoodProfileAllergenDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
}

export class FoodProfileExclusionDto {
  @ApiProperty() ingredientId: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: EXCLUSION_REASONS }) reason: (typeof EXCLUSION_REASONS)[number];
}

export class FoodProfileDto {
  @ApiProperty({ type: [FoodProfileAllergenDto] }) allergens: FoodProfileAllergenDto[];
  @ApiProperty({ type: [FoodProfileExclusionDto] }) excludedIngredients: FoodProfileExclusionDto[];
  @ApiProperty({ type: String, nullable: true }) allergenPolicyAcceptedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) allergenPolicyVersion: string | null;
  @ApiProperty() currentPolicyVersion: string;
  @ApiProperty({ enum: ALLERGEN_DECLARATIONS, nullable: true, type: String })
  allergenDeclaration: (typeof ALLERGEN_DECLARATIONS)[number] | null;
}

export class PublicAllergenDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
}

export class PublicIngredientOptionDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

/** One picture tile in "foods I do not eat": an ingredient staff chose to show (ADR 023). */
export class ExclusionTileDto {
  @ApiProperty({ description: 'Ingredient id (saved in excludedIngredients)' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) illustration: string | null;
  @ApiProperty({ type: String, nullable: true }) svgMarkup: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Ingredient category' })
  category: string | null;
}
