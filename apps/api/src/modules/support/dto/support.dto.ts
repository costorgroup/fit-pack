import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export const SUPPORT_STATUSES = ['OPEN', 'WAITING_CUSTOMER', 'RESOLVED'] as const;

/** Sent by the Cloudflare Email Worker for each message to podrska@ (signed, ADR 032). */
export class InboundEmailDto {
  @IsEmail() @MaxLength(254) @ApiProperty() from: string;
  @IsOptional() @IsString() @MaxLength(160) @ApiPropertyOptional() fromName?: string;
  @IsEmail() @MaxLength(254) @ApiProperty() to: string;
  @IsString() @MaxLength(998) @ApiProperty() subject: string;
  @IsString()
  @MaxLength(60_000)
  @ApiProperty({ description: 'Plain text (HTML converted)' })
  text: string;
  @IsOptional() @IsString() @MaxLength(400) @ApiPropertyOptional() messageId?: string;
  @IsOptional() @IsString() @MaxLength(400) @ApiPropertyOptional() inReplyTo?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @ApiPropertyOptional({ type: [String] })
  references?: string[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  @ApiPropertyOptional({
    type: [String],
    description: 'Attachment file names (files are not kept)',
  })
  attachments?: string[];
  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ description: 'Auto-Submitted / out-of-office: stored, never answered' })
  automatic?: boolean;
}

export class InboundResultDto {
  @ApiProperty({ enum: ['created', 'appended', 'duplicate', 'ignored'] }) result: string;
  @ApiProperty({ type: Number, nullable: true }) number: number | null;
}

export class SupportPersonDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

export class SupportThreadSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty({ example: 1042 }) number: number;
  @ApiProperty({ enum: ['EMAIL', 'APP', 'WEB'] }) channel: string;
  @ApiProperty({ enum: SUPPORT_STATUSES }) status: string;
  @ApiProperty() subject: string;
  @ApiProperty() contactEmail: string;
  @ApiProperty({ type: String, nullable: true }) contactName: string | null;
  @ApiProperty({ type: SupportPersonDto, nullable: true }) customer: SupportPersonDto | null;
  @ApiProperty({ type: SupportPersonDto, nullable: true }) assignedTo: SupportPersonDto | null;
  @ApiProperty() lastMessageAt: string;
  @ApiProperty({ description: 'The customer wrote last and nobody answered yet' })
  unanswered: boolean;
  @ApiProperty() preview: string;
}

export class SupportMessageDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: ['INBOUND', 'OUTBOUND', 'NOTE'] }) kind: string;
  @ApiProperty() text: string;
  @ApiProperty({ type: String, nullable: true, description: 'Full text with quotes' })
  fullText: string | null;
  @ApiProperty({ type: [String] }) attachments: string[];
  @ApiProperty({ type: String, nullable: true }) authorName: string | null;
  @ApiProperty({ type: String, nullable: true }) fromEmail: string | null;
  @ApiProperty() createdAt: string;
}

export class SupportOrderDto {
  @ApiProperty() id: string;
  @ApiProperty() number: string;
  @ApiProperty() status: string;
  @ApiProperty() totalAmount: string;
  @ApiProperty() createdAt: string;
}

export class SupportCustomerDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
  @ApiProperty({ type: String, nullable: true }) phone: string | null;
  @ApiProperty({ type: [SupportOrderDto] }) orders: SupportOrderDto[];
}

export class SupportThreadDto extends SupportThreadSummaryDto {
  @ApiProperty({ type: [SupportMessageDto] }) messages: SupportMessageDto[];
  @ApiProperty({ type: SupportCustomerDto, nullable: true })
  customerDetails: SupportCustomerDto | null;
}

export class SupportListQueryDto {
  @IsOptional()
  @IsIn([...SUPPORT_STATUSES, 'ACTIVE', 'ALL'])
  @ApiPropertyOptional({ description: 'ACTIVE = open or waiting (default)' })
  status?: string;
  @IsOptional() @IsIn(['mine', 'unassigned']) @ApiPropertyOptional() who?: string;
  @IsOptional() @IsString() @MaxLength(100) @ApiPropertyOptional() q?: string;
}

export class SupportSummaryDto {
  @ApiProperty() open: number;
  @ApiProperty() unanswered: number;
}

export class SupportTextDto {
  @IsString() @MinLength(1) @MaxLength(10_000) @ApiProperty() text: string;
}

export class UpdateSupportThreadDto {
  @IsOptional()
  @IsIn(SUPPORT_STATUSES)
  @ApiPropertyOptional({ enum: SUPPORT_STATUSES })
  status?: (typeof SUPPORT_STATUSES)[number];
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ type: String, nullable: true })
  assignedToId?: string | null;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() unassign?: boolean;
}

// ── Contact form of the public site ──────────────────────────────────────────

export class ContactFormDto {
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
  @IsEmail() @MaxLength(254) @ApiProperty() email: string;
  @IsOptional() @IsString() @MaxLength(32) @ApiPropertyOptional() phone?: string;
  @IsString() @MinLength(5) @MaxLength(5_000) @ApiProperty() message: string;
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @ApiPropertyOptional({ description: 'Hidden from people; a filled one is dropped as spam' })
  website?: string;
}

export class ContactReceiptDto {
  @ApiProperty() received: boolean;
}

// ── Customer side ────────────────────────────────────────────────────────────

export class CreateSupportThreadDto {
  @IsString() @MinLength(3) @MaxLength(200) @ApiProperty() subject: string;
  @IsString() @MinLength(1) @MaxLength(10_000) @ApiProperty() text: string;
}

export class MySupportMessageDto {
  @ApiProperty() id: string;
  @ApiProperty({ description: 'Written by FitPack support' }) fromUs: boolean;
  @ApiProperty() text: string;
  @ApiProperty({ type: [String] }) attachments: string[];
  @ApiProperty() createdAt: string;
}

export class MySupportThreadDto {
  @ApiProperty() id: string;
  @ApiProperty() number: number;
  @ApiProperty() subject: string;
  @ApiProperty({ enum: SUPPORT_STATUSES }) status: string;
  @ApiProperty() lastMessageAt: string;
  @ApiProperty({ description: 'Our answer is the latest message' }) answered: boolean;
  @ApiProperty({ type: [MySupportMessageDto] }) messages: MySupportMessageDto[];
}
