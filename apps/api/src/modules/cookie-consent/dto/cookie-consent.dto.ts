import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { COOKIE_APPLICATIONS, CONSENT_APPLICATIONS } from '../snapshot.js';

export const TECHNOLOGIES = [
  'HTTP_COOKIE',
  'LOCAL_STORAGE',
  'SESSION_STORAGE',
  'INDEXED_DB',
  'DEVICE_STORAGE',
  'SDK',
  'PIXEL',
] as const;
export const PARTIES = ['FIRST_PARTY', 'THIRD_PARTY'] as const;
export const DURATION_UNITS = [
  'SESSION',
  'MINUTES',
  'HOURS',
  'DAYS',
  'MONTHS',
  'YEARS',
  'PERSISTENT',
] as const;
export const DECISIONS = ['ACCEPT_ALL', 'NECESSARY_ONLY', 'CUSTOM', 'WITHDRAW'] as const;

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emptyToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

// ── Public ────────────────────────────────────────────────────────────────────

export class ConsentDefinitionDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() label: string;
  @ApiProperty() provider: string;
  @ApiProperty({ enum: PARTIES }) party: string;
  @ApiProperty({ enum: TECHNOLOGIES }) technology: string;
  @ApiProperty() purpose: string;
  @ApiProperty({ type: String, nullable: true }) privacyPolicyUrl: string | null;
  @ApiProperty({ type: String, nullable: true }) domain: string | null;
  @ApiProperty({ enum: DURATION_UNITS }) durationUnit: string;
  @ApiProperty({ type: Number, nullable: true }) durationValue: number | null;
  @ApiProperty({ type: [String] }) applications: string[];
}

export class ConsentCategoryDto {
  @ApiProperty() key: string;
  @ApiProperty() label: string;
  @ApiProperty() description: string;
  @ApiProperty() required: boolean;
  @ApiProperty({ description: 'Consent version; rises on a material change' }) version: number;
  @ApiProperty({ type: [ConsentDefinitionDto] }) definitions: ConsentDefinitionDto[];
}

export class ConsentConfigDto {
  @ApiProperty() revisionId: string;
  @ApiProperty() revisionNumber: number;
  @ApiProperty() publishedAt: string;
  @ApiProperty({ type: [ConsentCategoryDto] }) categories: ConsentCategoryDto[];
}

export class ConsentConfigQueryDto {
  @IsIn(CONSENT_APPLICATIONS)
  @ApiProperty({ enum: CONSENT_APPLICATIONS })
  app: (typeof CONSENT_APPLICATIONS)[number];
}

export class ConsentLookupQueryDto extends ConsentConfigQueryDto {
  @IsUUID('4') @ApiProperty() consentId: string;
}

export class RecordConsentDto {
  @IsUUID('4') @ApiProperty() revisionId: string;
  @IsIn(CONSENT_APPLICATIONS)
  @ApiProperty({ enum: CONSENT_APPLICATIONS })
  app: (typeof CONSENT_APPLICATIONS)[number];
  @IsIn(DECISIONS) @ApiProperty({ enum: DECISIONS }) decision: (typeof DECISIONS)[number];
  @IsObject()
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'boolean' },
    description: 'Every optional category offered to this application → granted',
  })
  choices: Record<string, boolean>;
  @IsOptional()
  @IsUUID('4')
  @ApiPropertyOptional({ description: "This browser's earlier consent id" })
  consentId?: string;
}

export class ConsentReceiptDto {
  @ApiProperty() consentId: string;
  @ApiProperty() receiptId: string;
  @ApiProperty() revisionId: string;
  @ApiProperty() revisionNumber: number;
  @ApiProperty({ enum: DECISIONS }) decision: string;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'boolean' } })
  choices: Record<string, boolean>;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'number' } })
  versions: Record<string, number>;
  @ApiProperty() recordedAt: string;
  @ApiProperty() expiresAt: string;
}

// ── Admin ─────────────────────────────────────────────────────────────────────

export class CookieCategoryAdminDto {
  @ApiProperty() id: string;
  @ApiProperty() key: string;
  @ApiProperty() label: string;
  @ApiProperty() description: string;
  @ApiProperty() required: boolean;
  @ApiProperty() sortOrder: number;
  @ApiProperty({ enum: ['ACTIVE', 'ARCHIVED'] }) status: string;
  @ApiProperty({ description: 'Registry entries that are not archived' }) activeEntries: number;
  @ApiProperty({ type: [String], description: 'Code adapters bound to its entries' })
  integrationKeys: string[];
  @ApiProperty({ description: 'Consent version in the published revision (0: not published)' })
  publishedVersion: number;
  @ApiProperty() updatedAt: string;
}

export class SaveCookieCategoryDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(80) @ApiProperty() label: string;
  @Transform(trim) @IsString() @MinLength(10) @MaxLength(1000) @ApiProperty() description: string;
  @IsInt() @Min(0) @Max(10_000) @ApiProperty() sortOrder: number;
}

export class CreateCookieCategoryDto extends SaveCookieCategoryDto {
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{1,39}$/, {
    message: 'Ključ: mala slova, cifre i _, počinje slovom (npr. personalization).',
  })
  @ApiProperty({ description: 'Stable machine key; cannot be changed later' })
  key: string;
}

export class ReorderCookieCategoriesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  @ApiProperty({ type: [String] })
  ids: string[];
}

export class CookieDefinitionAdminDto extends ConsentDefinitionDto {
  @ApiProperty() categoryId: string;
  @ApiProperty() categoryKey: string;
  @ApiProperty({ type: String, nullable: true }) integrationKey: string | null;
  @ApiProperty({ type: String, nullable: true }) path: string | null;
  @ApiProperty({
    enum: ['PUBLISHED', 'NEW', 'CHANGED', 'ARCHIVED', 'ARCHIVED_UNPUBLISHED'],
    description: 'Compared with the published revision',
  })
  publishState: string;
  @ApiProperty({ type: String, nullable: true }) archivedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) updatedBy: string | null;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}

export class CookieDefinitionQueryDto {
  @IsOptional() @IsString() @MaxLength(80) @ApiPropertyOptional() q?: string;
  @IsOptional() @IsUUID('4') @ApiPropertyOptional() categoryId?: string;
  @IsOptional()
  @IsIn(COOKIE_APPLICATIONS)
  @ApiPropertyOptional({ enum: COOKIE_APPLICATIONS })
  application?: string;
  @IsOptional()
  @IsIn(['active', 'archived', 'all'])
  @ApiPropertyOptional({ enum: ['active', 'archived', 'all'] })
  state?: 'active' | 'archived' | 'all';
}

export class SaveCookieDefinitionDto {
  @IsUUID('4') @ApiProperty() categoryId: string;
  @Transform(trim)
  @IsString()
  @Matches(/^[A-Za-z0-9_.:*-]{1,120}$/, {
    message: 'Naziv: slova, cifre i _ . : - (* za šablon, npr. _ga_*).',
  })
  @ApiProperty({ description: 'Cookie / storage name or pattern (`*` wildcard)' })
  name: string;
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() label: string;
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() provider: string;
  @IsIn(PARTIES) @ApiProperty({ enum: PARTIES }) party: (typeof PARTIES)[number];
  @IsIn(TECHNOLOGIES)
  @ApiProperty({ enum: TECHNOLOGIES })
  technology: (typeof TECHNOLOGIES)[number];
  @Transform(trim) @IsString() @MinLength(10) @MaxLength(1000) @ApiProperty() purpose: string;
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(60)
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Code-defined adapter key' })
  integrationKey?: string | null;
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(500)
  @Matches(/^https:\/\/[^\s<>"']+$/, { message: 'Adresa mora počinjati sa https://.' })
  @ApiPropertyOptional({ type: String, nullable: true })
  privacyPolicyUrl?: string | null;
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @Matches(/^\.?[a-z0-9.-]{1,200}$/i, { message: 'Domen: npr. fitpack.rs ili .fitpack.rs.' })
  @ApiPropertyOptional({ type: String, nullable: true })
  domain?: string | null;
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @Matches(/^\/[^\s]{0,199}$/, { message: 'Putanja počinje sa /.' })
  @ApiPropertyOptional({ type: String, nullable: true })
  path?: string | null;
  @IsIn(DURATION_UNITS)
  @ApiProperty({ enum: DURATION_UNITS })
  durationUnit: (typeof DURATION_UNITS)[number];
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  @ApiPropertyOptional({ type: Number, nullable: true })
  durationValue?: number | null;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(COOKIE_APPLICATIONS, { each: true })
  @ApiProperty({ enum: COOKIE_APPLICATIONS, isArray: true })
  applications: (typeof COOKIE_APPLICATIONS)[number][];
}

export class ConsentChangeDto {
  @ApiProperty() categoryKey: string;
  @ApiProperty() kind: string;
  @ApiProperty() material: boolean;
  @ApiProperty() description: string;
}

export class ConsentPreviewDto {
  @ApiProperty({ type: ConsentConfigDto }) WEBSITE: ConsentConfigDto;
  @ApiProperty({ type: ConsentConfigDto }) APP: ConsentConfigDto;
  @ApiProperty({ type: ConsentConfigDto }) ADMIN: ConsentConfigDto;
  @ApiProperty({ type: ConsentConfigDto }) MOBILE: ConsentConfigDto;
}

export class ConsentDraftDto {
  @ApiProperty({ type: Number, nullable: true }) publishedNumber: number | null;
  @ApiProperty({ type: String, nullable: true }) publishedAt: string | null;
  @ApiProperty({ type: [ConsentChangeDto] }) changes: ConsentChangeDto[];
  @ApiProperty({ type: [String], description: 'Categories that must ask again' })
  requiredMaterialKeys: string[];
  @ApiProperty({ type: [String], description: 'Optional categories that may be marked material' })
  optionalKeys: string[];
  @ApiProperty({ type: ConsentPreviewDto }) preview: ConsentPreviewDto;
  @ApiProperty({ type: [String], description: 'Integration keys known to the code' })
  knownIntegrationKeys: string[];
}

export class PublishConsentDto {
  @Transform(trim)
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  @ApiProperty({ description: 'What changed, for the history' })
  changeSummary: string;
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @ApiProperty({
    type: [String],
    description: 'Extra categories to treat as material (detected ones are always included)',
  })
  materialKeys: string[];
  @IsBoolean() @ApiProperty() confirm: boolean;
  @IsOptional()
  @IsInt()
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Revision number seen in the preview; refused if another was published since',
  })
  expectedNumber?: number | null;
}

export class ConsentRevisionDto {
  @ApiProperty() id: string;
  @ApiProperty() number: number;
  @ApiProperty() changeSummary: string;
  @ApiProperty({ type: [String] }) materialKeys: string[];
  @ApiProperty({ type: 'object', additionalProperties: { type: 'number' } })
  categoryVersions: Record<string, number>;
  @ApiProperty() publishedAt: string;
  @ApiProperty() publishedBy: string;
  @ApiProperty({ description: 'Receipts recorded on this revision' }) receipts: number;
}

export class ConsentRevisionDetailDto extends ConsentRevisionDto {
  @ApiProperty({ type: ConsentPreviewDto }) preview: ConsentPreviewDto;
}

export class ConsentStatsDto {
  @ApiProperty({ type: Number, nullable: true }) revisionNumber: number | null;
  @ApiProperty() acceptAll: number;
  @ApiProperty() necessaryOnly: number;
  @ApiProperty() custom: number;
  @ApiProperty() withdraw: number;
}
