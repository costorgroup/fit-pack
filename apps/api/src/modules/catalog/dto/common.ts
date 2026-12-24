import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';

/** Decimal transported as a string (ADR 007). */
export const QUANTITY = /^\d{1,10}(\.\d{1,4})?$/;
export const MONEY = /^\d{1,12}(\.\d{1,2})?$/;
export const FACTOR = /^\d{1,3}(\.\d{1,4})?$/;

export const DecimalField = (pattern: RegExp, example: string, description?: string) =>
  applyDecorators(
    IsString(),
    Matches(pattern, { message: 'Unesite broj (decimalni separator je tačka).' }),
    ApiProperty({ type: String, example, pattern: pattern.source, description }),
  );

export const OptionalDecimalField = (pattern: RegExp, example: string, description?: string) =>
  applyDecorators(
    IsOptional(),
    IsString(),
    Matches(pattern, { message: 'Unesite broj (decimalni separator je tačka).' }),
    ApiPropertyOptional({
      type: String,
      example,
      pattern: pattern.source,
      nullable: true,
      description,
    }),
  );

export const MEASURE_UNITS = ['G', 'KG', 'ML', 'L', 'PIECE'] as const;
export const CANONICAL_UNITS = ['G', 'ML', 'PIECE'] as const;
export const ALLERGEN_RELATIONS = ['CONTAINS', 'MAY_CONTAIN', 'CROSS_CONTACT_RISK'] as const;
export const NUTRITION_BASES = ['PER_100G', 'PER_100ML', 'PER_PIECE'] as const;
export const MEAL_CATEGORIES = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'COMPONENT'] as const;
export const VERSION_STATUSES = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'RETIRED'] as const;
export { CALORIE_TIERS, PORTION_TIERS } from '../calc/calorie-levels.js';
export const EXCLUSION_REASONS = ['DISLIKE', 'DIET_CHOICE', 'OTHER'] as const;
