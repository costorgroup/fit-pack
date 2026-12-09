import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  Equals,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PASSWORD_MAX, PASSWORD_MIN } from '../../auth/dto/auth.dto.js';

export const MAX_HOUSEHOLD_MEMBERS = 6;

/** What can be taken over from another person (ADR 020). Allergens only as a suggestion. */
export const COPY_PARTS = ['ADDRESS', 'FOOD_PREFERENCES', 'ALLERGENS'] as const;
export type TCopyPart = (typeof COPY_PARTS)[number];

const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class SaveHouseholdMemberDto {
  @IsString() @MinLength(1) @MaxLength(120) @ApiProperty({ example: 'Ana' }) displayName: string;
  @IsOptional()
  @IsString()
  @MaxLength(40)
  @ApiPropertyOptional({ type: String, nullable: true, example: 'Partnerka' })
  label?: string | null;
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(COPY_PARTS, { each: true })
  @ApiPropertyOptional({
    enum: COPY_PARTS,
    isArray: true,
    description: 'New person only: take these over from the signed-in customer',
  })
  copy?: TCopyPart[];
}

export class CopyHouseholdDataDto {
  @IsOptional()
  @IsUUID('4')
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Omit for the signed-in customer',
  })
  fromPersonId?: string | null;
  @IsOptional()
  @IsUUID('4')
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Omit for the signed-in customer',
  })
  toPersonId?: string | null;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(COPY_PARTS.length)
  @ArrayUnique()
  @IsIn(COPY_PARTS, { each: true })
  @ApiProperty({ enum: COPY_PARTS, isArray: true })
  parts: TCopyPart[];
}

export class InviteHouseholdMemberDto {
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Unesite ispravnu adresu e-pošte.' })
  @MaxLength(254)
  @ApiProperty({ example: 'ana@example.rs' })
  email: string;
}

export class HouseholdClaimInfoDto {
  @ApiProperty() memberName: string;
  @ApiProperty() ownerName: string;
  @ApiProperty() email: string;
  @ApiProperty() expiresAt: string;
}

export class ClaimHouseholdProfileDto {
  @IsString() @Length(20, 128) @ApiProperty() token: string;
  @IsString()
  @MinLength(PASSWORD_MIN, { message: `Lozinka mora imati najmanje ${PASSWORD_MIN} karaktera.` })
  @MaxLength(PASSWORD_MAX)
  @ApiProperty({ minLength: PASSWORD_MIN })
  password: string;
  @IsBoolean()
  @Equals(true, {
    message: 'Potrebna je saglasnost sa uslovima korišćenja i politikom privatnosti.',
  })
  @ApiProperty()
  acceptTerms: boolean;
}

export class ReadyQuoteDto {
  @ApiProperty() quoteId: string;
  @ApiProperty() totalAmount: string;
  @ApiProperty() consumptionDays: number;
  @ApiProperty() expiresAt: string;
}

export class HouseholdInviteDto {
  @ApiProperty() email: string;
  @ApiProperty() expiresAt: string;
}

export class HouseholdPersonDto {
  @ApiProperty() id: string;
  @ApiProperty({ description: 'The signed-in account itself' }) isOwner: boolean;
  @ApiProperty({ type: String, nullable: true }) displayName: string | null;
  @ApiProperty({ type: String, nullable: true }) label: string | null;
  @ApiProperty() onboardingState: string;
  @ApiProperty({ description: 'Has an active plan' }) hasActivePlan: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'Default address, short' })
  address: string | null;
  @ApiProperty({ type: ReadyQuoteDto, nullable: true, description: 'Confirmed plan not paid yet' })
  readyQuote: ReadyQuoteDto | null;
  @ApiProperty({ description: 'Answered the allergen question (copying allergens is closed)' })
  allergensDeclared: boolean;
  @ApiProperty({ type: HouseholdInviteDto, nullable: true, description: 'Open takeover invite' })
  invite: HouseholdInviteDto | null;
}

export class HouseholdDto {
  @ApiProperty({ type: [HouseholdPersonDto] }) people: HouseholdPersonDto[];
  @ApiProperty() maxMembers: number;
}
