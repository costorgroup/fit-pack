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
  @ApiProperty({ type: String, nullable: true }) titleEn: string | null;
  @ApiProperty({ type: String, nullable: true }) summaryEn: string | null;
  @ApiProperty({ type: String, nullable: true }) bodyEn: string | null;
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
  @ApiProperty({ type: String, nullable: true }) titleEn: string | null;
  @ApiProperty({ type: String, nullable: true }) summaryEn: string | null;
  @ApiProperty({ type: String, nullable: true }) bodyEn: string | null;
}

export class SavePageDto {
  @IsString() @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/) @MaxLength(80) @ApiProperty() slug: string;
  @IsIn(CMS_KINDS) @ApiProperty({ enum: CMS_KINDS }) kind: (typeof CMS_KINDS)[number];
  @IsString() @MinLength(2) @MaxLength(160) @ApiProperty() title: string;
  @IsOptional() @IsString() @MaxLength(300) @ApiPropertyOptional() summary?: string;
  @IsString() @MinLength(1) @MaxLength(60_000) @ApiProperty() body: string;
  @IsOptional() @IsString() @MaxLength(160) @ApiPropertyOptional() titleEn?: string;
  @IsOptional() @IsString() @MaxLength(300) @ApiPropertyOptional() summaryEn?: string;
  @IsOptional() @IsString() @MaxLength(60_000) @ApiPropertyOptional() bodyEn?: string;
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
  @ApiProperty({ type: String, nullable: true }) questionEn: string | null;
  @ApiProperty({ type: String, nullable: true }) answerEn: string | null;
}

export class SaveFaqDto {
  @IsString() @MinLength(2) @MaxLength(60) @ApiProperty() category: string;
  @IsString() @MinLength(5) @MaxLength(300) @ApiProperty() question: string;
  @IsString() @MinLength(5) @MaxLength(3000) @ApiProperty() answer: string;
  @IsInt() @Min(0) @Max(10_000) @ApiProperty() sortOrder: number;
  @IsBoolean() @ApiProperty() isPublished: boolean;
  @IsOptional() @IsString() @MaxLength(300) @ApiPropertyOptional() questionEn?: string;
  @IsOptional() @IsString() @MaxLength(3000) @ApiPropertyOptional() answerEn?: string;
}

export class TestimonialDto {
  @ApiProperty() id: string;
  @ApiProperty() authorName: string;
  @ApiProperty({ type: String, nullable: true }) detail: string | null;
  @ApiProperty() quote: string;
  @ApiProperty({ type: String, nullable: true }) quoteEn: string | null;
  @ApiProperty() consentConfirmed: boolean;
  @ApiProperty() sortOrder: number;
  @ApiProperty() isPublished: boolean;
}

export class PublicTestimonialDto {
  @ApiProperty() id: string;
  @ApiProperty() authorName: string;
  @ApiProperty({ type: String, nullable: true }) detail: string | null;
  @ApiProperty() quote: string;
  @ApiProperty({ type: String, nullable: true }) quoteEn: string | null;
}

export class SaveTestimonialDto {
  @IsString() @MinLength(2) @MaxLength(80) @ApiProperty() authorName: string;
  @IsOptional() @IsString() @MaxLength(120) @ApiPropertyOptional() detail?: string;
  @IsString() @MinLength(10) @MaxLength(600) @ApiProperty() quote: string;
  @IsOptional() @IsString() @MaxLength(600) @ApiPropertyOptional() quoteEn?: string;
  @IsBoolean()
  @ApiProperty({ description: 'The customer agreed to have these words published' })
  consentConfirmed: boolean;
  @IsInt() @Min(0) @Max(10_000) @ApiProperty() sortOrder: number;
  @IsBoolean() @ApiProperty() isPublished: boolean;
}

const PHONE = /^$|^\+?[\d /()-]{6,31}$/;
const link = (hosts: string) => new RegExp(`^$|^https://(www\\.|m\\.)?(${hosts})/\\S+$`);
const message = (example: string) => ({ message: `Unesite ispravan podatak, npr. ${example}.` });

/** How customers reach us, shown on the website; an empty field hides the channel (ADR 045). */
export class ContactChannelsDto {
  @Matches(PHONE, message('+381 34 123 456')) @ApiProperty() supportPhone: string;
  @Matches(/^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, message('kontakt@firma.rs'))
  @MaxLength(254)
  @ApiProperty()
  supportEmail: string;
  @Matches(PHONE, message('+381 60 123 4567')) @ApiProperty() viberPhone: string;
  @Matches(PHONE, message('+381 60 123 4567')) @ApiProperty() whatsappPhone: string;
  @Matches(link('instagram\\.com'), message('https://www.instagram.com/profil'))
  @MaxLength(2048)
  @ApiProperty()
  instagramUrl: string;
  @Matches(link('facebook\\.com|fb\\.com'), message('https://www.facebook.com/stranica'))
  @MaxLength(2048)
  @ApiProperty()
  facebookUrl: string;
  @Matches(link('tiktok\\.com'), message('https://www.tiktok.com/@profil'))
  @MaxLength(2048)
  @ApiProperty()
  tiktokUrl: string;
  @Matches(link('apps\\.apple\\.com'), message('https://apps.apple.com/rs/app/…'))
  @MaxLength(2048)
  @ApiProperty({ description: 'Only a published App Store listing' })
  appStoreUrl: string;
  @Matches(link('play\\.google\\.com'), message('https://play.google.com/store/apps/details?id=…'))
  @MaxLength(2048)
  @ApiProperty({ description: 'Only a published Google Play listing' })
  playStoreUrl: string;
}
