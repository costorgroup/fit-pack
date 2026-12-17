import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { LEGAL_TYPES } from '../legal-rules.js';

const ACTIONS = ['ACCEPTED', 'ACKNOWLEDGED'] as const;
const STATUSES = ['DRAFT', 'ACTIVE', 'SUPERSEDED', 'DISCARDED'] as const;

/** A published version as the public sees it (no author data). */
export class LegalDocumentSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: LEGAL_TYPES }) type: string;
  @ApiProperty() versionLabel: string;
  @ApiProperty() title: string;
  @ApiProperty() locale: string;
  @ApiProperty({ type: String, nullable: true }) changeSummary: string | null;
  @ApiProperty() requiresReview: boolean;
  @ApiProperty({ enum: STATUSES }) status: string;
  @ApiProperty({ type: String, nullable: true }) effectiveAt: string | null;
  @ApiProperty({ type: String, nullable: true }) publishedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) supersededAt: string | null;
  @ApiProperty({ description: 'No legal review is recorded for this version' })
  pendingLegalReview: boolean;
  @ApiProperty({
    enum: [...ACTIONS, 'NONE'],
    description: 'What a customer does with this document type (NONE: information only)',
  })
  requiredAction: string;
}

export class LegalDocumentDto extends LegalDocumentSummaryDto {
  @ApiProperty({ description: 'Limited Markdown; render with the safe parser, never as HTML' })
  content: string;
  @ApiProperty({ type: String, nullable: true }) contentHash: string | null;
}

export class LegalRequirementDto {
  @ApiProperty({ enum: LEGAL_TYPES }) type: string;
  @ApiProperty({ enum: ACTIONS }) action: string;
  @ApiProperty({ type: LegalDocumentDto }) document: LegalDocumentDto;
}

export class LegalStatusDto {
  @ApiProperty({ description: 'Ordinary use of the app is allowed' }) allowed: boolean;
  @ApiProperty({ type: [LegalRequirementDto] }) outstanding: LegalRequirementDto[];
}

export class LegalAcceptanceItemDto {
  @IsUUID('4') @ApiProperty() documentVersionId: string;
  @IsIn(ACTIONS) @ApiProperty({ enum: ACTIONS }) action: 'ACCEPTED' | 'ACKNOWLEDGED';
}

export class AcceptLegalDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => LegalAcceptanceItemDto)
  @ApiProperty({ type: [LegalAcceptanceItemDto] })
  items: LegalAcceptanceItemDto[];
}

// ── Admin ─────────────────────────────────────────────────────────────────────

export class AdminLegalVersionDto extends LegalDocumentDto {
  @ApiProperty() jurisdiction: string;
  @ApiProperty({ type: String, nullable: true }) legalReviewer: string | null;
  @ApiProperty({ type: String, nullable: true }) legalReviewedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) provenance: string | null;
  @ApiProperty({ type: String, nullable: true }) copiedFromId: string | null;
  @ApiProperty({ type: String, nullable: true }) createdBy: string | null;
  @ApiProperty({ type: String, nullable: true }) updatedBy: string | null;
  @ApiProperty({ type: String, nullable: true }) publishedBy: string | null;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}

export class LegalVersionQueryDto {
  @IsOptional() @IsIn(LEGAL_TYPES) @ApiPropertyOptional({ enum: LEGAL_TYPES }) type?: string;
  @IsOptional() @IsIn(STATUSES) @ApiPropertyOptional({ enum: STATUSES }) status?: string;
}

export class SaveLegalDraftDto {
  @IsIn(LEGAL_TYPES) @ApiProperty({ enum: LEGAL_TYPES }) type: (typeof LEGAL_TYPES)[number];
  @IsString()
  @Matches(/^[0-9A-Za-z][0-9A-Za-z._-]{0,31}$/, {
    message: 'Oznaka verzije: slova, cifre, tačka, crtica (npr. 2027-01 ili 1.2).',
  })
  @ApiProperty({ example: '2027-01' })
  versionLabel: string;
  @IsString() @MinLength(3) @MaxLength(160) @ApiProperty() title: string;
  @IsString() @MinLength(20) @MaxLength(200_000) @ApiProperty() content: string;
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @ApiPropertyOptional({ type: String, nullable: true })
  changeSummary?: string | null;
  @IsBoolean()
  @ApiProperty({ description: 'Customers must confirm this exact version again' })
  requiresReview: boolean;
}

export class CreateLegalDraftDto extends SaveLegalDraftDto {
  @IsOptional()
  @IsUUID('4')
  @ApiPropertyOptional({ description: 'Start from the text of this version' })
  copyFromId?: string;
}

export class PublishLegalDto {
  @IsBoolean()
  @Equals(true, { message: 'Potvrdite objavu.' })
  @ApiProperty()
  confirm: boolean;
  @IsOptional()
  @IsUUID('4')
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Version in force when the dialog opened; publication is refused if it changed',
  })
  expectedActiveId?: string | null;
}

export class LegalReviewDto {
  @IsString() @MinLength(3) @MaxLength(160) @ApiProperty() reviewer: string;
}

export class LegalStatsDto {
  @ApiProperty() versionId: string;
  @ApiProperty({ enum: LEGAL_TYPES }) type: string;
  @ApiProperty() versionLabel: string;
  @ApiProperty({ enum: ACTIONS }) action: string;
  @ApiProperty({ description: 'Customers whose records cover the version in force' })
  confirmed: number;
  @ApiProperty({ description: 'Active customer accounts that can sign in' }) customers: number;
}
