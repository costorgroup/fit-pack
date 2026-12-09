import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const CMS_KINDS = ['PAGE', 'LEGAL', 'BLOG'] as const;

export class CmsPageDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty({ enum: CMS_KINDS }) kind: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) summary: string | null;
  @ApiProperty() body: string;
  @ApiProperty() status: string;
  @ApiProperty() version: number;
  @ApiProperty({ type: String, nullable: true }) publishedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) legalReviewedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) legalReviewer: string | null;
  @ApiProperty() updatedAt: string;
}

export class PublicPageDto {
  @ApiProperty() slug: string;
  @ApiProperty() kind: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) summary: string | null;
  @ApiProperty({ description: 'Limited Markdown' }) body: string;
  @ApiProperty() version: number;
  @ApiProperty() publishedAt: string;
  @ApiProperty({ description: 'Legal text not yet reviewed by counsel (show a notice)' })
  pendingLegalReview: boolean;
}

export class SavePageDto {
  @IsString() @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/) @MaxLength(80) @ApiProperty() slug: string;
  @IsIn(CMS_KINDS) @ApiProperty({ enum: CMS_KINDS }) kind: (typeof CMS_KINDS)[number];
  @IsString() @MinLength(2) @MaxLength(160) @ApiProperty() title: string;
  @IsOptional() @IsString() @MaxLength(300) @ApiPropertyOptional() summary?: string;
  @IsString() @MinLength(1) @MaxLength(60_000) @ApiProperty() body: string;
}

export class LegalReviewDto {
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  @ApiProperty({ description: 'Reviewer name and firm' })
  reviewer: string;
}

export class FaqEntryDto {
  @ApiProperty() id: string;
  @ApiProperty() category: string;
  @ApiProperty() question: string;
  @ApiProperty() answer: string;
  @ApiProperty() sortOrder: number;
  @ApiProperty() isPublished: boolean;
}

export class SaveFaqDto {
  @IsString() @MinLength(2) @MaxLength(60) @ApiProperty() category: string;
  @IsString() @MinLength(5) @MaxLength(300) @ApiProperty() question: string;
  @IsString() @MinLength(5) @MaxLength(3000) @ApiProperty() answer: string;
  @IsInt() @Min(0) @Max(10_000) @ApiProperty() sortOrder: number;
  @IsBoolean() @ApiProperty() isPublished: boolean;
}
