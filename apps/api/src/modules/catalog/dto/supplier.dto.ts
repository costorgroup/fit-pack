import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  DecimalField,
  FACTOR,
  MEASURE_UNITS,
  MONEY,
  OptionalDecimalField,
  QUANTITY,
} from './common.js';
import { PriceDto } from './ingredient.dto.js';

const VAT = /^\d{1,2}(\.\d{1,2})?$|^100(\.0{1,2})?$/;

const optionalText = (max: number) => [
  IsOptional(),
  IsString(),
  MaxLength(max),
  ApiPropertyOptional({ type: String, nullable: true }),
];
const OptionalText = (max: number) => applyDecorators(...optionalText(max));

export class SupplierContactInputDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  @ApiProperty({ example: 'Marko Petrović' })
  name: string;
  @OptionalText(80) role?: string | null;
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  @ApiPropertyOptional({ type: String, nullable: true })
  email?: string | null;
  @OptionalText(32) phone?: string | null;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() isPrimary?: boolean;
  @OptionalText(500) notes?: string | null;
}

export class CreateSupplierDto {
  @IsString() @MinLength(2) @MaxLength(160) @ApiProperty() name: string;
  @OptionalText(20) taxId?: string | null;
  @OptionalText(20) registrationNumber?: string | null;
  @OptionalText(300) address?: string | null;
  @OptionalText(200) website?: string | null;
  @OptionalText(40) bankAccount?: string | null;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(60)
  @ApiPropertyOptional({ type: Number, nullable: true })
  leadTimeDays?: number | null;
  @OptionalDecimalField(MONEY, '5000.00') minimumOrderRsd?: string | null;
  @OptionalText(1000) notes?: string | null;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => SupplierContactInputDto)
  @ApiPropertyOptional({ type: [SupplierContactInputDto], description: 'Initial contacts' })
  contacts?: SupplierContactInputDto[];
}

export class UpdateSupplierDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(160) @ApiPropertyOptional() name?: string;
  @OptionalText(20) taxId?: string | null;
  @OptionalText(20) registrationNumber?: string | null;
  @OptionalText(300) address?: string | null;
  @OptionalText(200) website?: string | null;
  @OptionalText(40) bankAccount?: string | null;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(60)
  @ApiPropertyOptional({ type: Number, nullable: true })
  leadTimeDays?: number | null;
  @OptionalDecimalField(MONEY, '5000.00') minimumOrderRsd?: string | null;
  @OptionalText(1000) notes?: string | null;
  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE'] })
  status?: 'ACTIVE' | 'INACTIVE';
}

export class PriceInputDto {
  @DecimalField(MONEY, '850.00', 'RSD per pack, excluding VAT') amount: string;
  @DecimalField(VAT, '10.00') vatRatePercent: string;
  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ description: 'Defaults to now' })
  validFrom?: string;
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @ApiPropertyOptional({ type: String, nullable: true })
  sourceDocument?: string | null;
}

export class CreateSupplierItemDto {
  @IsUUID() @ApiProperty() ingredientId: string;
  @DecimalField(QUANTITY, '1.0000') packQuantity: string;
  @IsIn(MEASURE_UNITS)
  @ApiProperty({ enum: MEASURE_UNITS })
  packUnit: (typeof MEASURE_UNITS)[number];
  @IsOptional()
  @IsString()
  @MaxLength(60)
  @ApiPropertyOptional({ type: String, nullable: true })
  supplierSku?: string | null;
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ type: Number, nullable: true })
  minOrderPacks?: number | null;
  @OptionalDecimalField(
    FACTOR,
    '0.8500',
    "This supplier's edible share; empty = ingredient default",
  )
  edibleYield?: string | null;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() isPreferred?: boolean;
  @IsOptional()
  @ValidateNested()
  @Type(() => PriceInputDto)
  @ApiPropertyOptional({ type: PriceInputDto })
  initialPrice?: PriceInputDto;
}

export class UpdateSupplierItemDto {
  @OptionalDecimalField(QUANTITY, '1.0000', 'Only while the offer was never ordered')
  packQuantity?: string;
  @IsOptional()
  @IsIn(MEASURE_UNITS)
  @ApiPropertyOptional({ enum: MEASURE_UNITS })
  packUnit?: (typeof MEASURE_UNITS)[number];
  @OptionalText(200) description?: string | null;
  @OptionalDecimalField(FACTOR, '0.8500') edibleYield?: string | null;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() isPreferred?: boolean;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() isActive?: boolean;
  @IsOptional()
  @IsString()
  @MaxLength(60)
  @ApiPropertyOptional({ type: String, nullable: true })
  supplierSku?: string | null;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ type: Number, nullable: true })
  minOrderPacks?: number | null;
}

export class SupplierContactDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) role: string | null;
  @ApiProperty({ type: String, nullable: true }) email: string | null;
  @ApiProperty({ type: String, nullable: true }) phone: string | null;
  @ApiProperty() isPrimary: boolean;
  @ApiProperty({ type: String, nullable: true }) notes: string | null;
}

export class SupplierDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) taxId: string | null;
  @ApiProperty({ type: String, nullable: true }) registrationNumber: string | null;
  @ApiProperty({ type: String, nullable: true }) address: string | null;
  @ApiProperty({ type: String, nullable: true }) website: string | null;
  @ApiProperty({ type: String, nullable: true }) bankAccount: string | null;
  @ApiProperty({ type: SupplierContactDto, nullable: true })
  primaryContact: SupplierContactDto | null;
  @ApiProperty() contactCount: number;
  @ApiProperty({ type: Number, nullable: true }) leadTimeDays: number | null;
  @ApiProperty({ type: String, nullable: true }) minimumOrderRsd: string | null;
  @ApiProperty({ enum: ['ACTIVE', 'INACTIVE'] }) status: 'ACTIVE' | 'INACTIVE';
  @ApiProperty({ type: String, nullable: true }) notes: string | null;
  @ApiProperty() itemCount: number;
}

export class SupplierItemDto {
  @ApiProperty() id: string;
  @ApiProperty() ingredientId: string;
  @ApiProperty() ingredientName: string;
  @ApiProperty() ingredientSku: string;
  @ApiProperty({ enum: ['G', 'ML', 'PIECE'] }) canonicalUnit: 'G' | 'ML' | 'PIECE';
  @ApiProperty({ type: String, nullable: true }) ingredientIllustration: string | null;
  @ApiProperty({ type: String, nullable: true }) ingredientSvgMarkup: string | null;
  @ApiProperty({ type: String, nullable: true }) supplierSku: string | null;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty() packQuantity: string;
  @ApiProperty({ enum: MEASURE_UNITS }) packUnit: (typeof MEASURE_UNITS)[number];
  @ApiProperty({ type: Number, nullable: true }) minOrderPacks: number | null;
  @ApiProperty({ type: String, nullable: true, description: 'Null = ingredient default' })
  edibleYield: string | null;
  @ApiProperty() ingredientDefaultYield: string;
  @ApiProperty() isPreferred: boolean;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ description: 'False once ordered: then the pack size is fixed' })
  packEditable: boolean;
  @ApiProperty({ type: PriceDto, nullable: true }) currentPrice: PriceDto | null;
  @ApiProperty({ type: String, nullable: true }) unitCost: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Per edible unit (÷ yield)' })
  edibleUnitCost: string | null;
  @ApiProperty({ type: [PriceDto] }) priceHistory: PriceDto[];
}

export class SupplierDetailDto extends SupplierDto {
  @ApiProperty({ type: [SupplierContactDto] }) contacts: SupplierContactDto[];
  @ApiProperty({ type: [SupplierItemDto] }) items: SupplierItemDto[];
}

export class DeleteResultDto {
  @ApiProperty({
    enum: ['DELETED', 'ARCHIVED'],
    description: 'ARCHIVED: history still references it, so it is hidden instead',
  })
  outcome: 'DELETED' | 'ARCHIVED';
}

export class PackagingPriceInputDto {
  @DecimalField(QUANTITY, '24.5000', 'RSD per unit, excluding VAT') unitAmount: string;
  @DecimalField(VAT, '20.00') vatRatePercent: string;
  @IsOptional() @IsDateString() @ApiPropertyOptional() validFrom?: string;
  @IsOptional() @IsUUID() @ApiPropertyOptional({ type: String, nullable: true }) supplierId?:
    | string
    | null;
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @ApiPropertyOptional({ type: String, nullable: true })
  sourceDocument?: string | null;
}

export class CreatePackagingDto {
  @IsString() @MaxLength(40) @ApiProperty({ example: 'BOX-750' }) code: string;
  @IsString() @MinLength(2) @MaxLength(160) @ApiProperty() name: string;
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @ApiPropertyOptional({ type: String, nullable: true })
  material?: string | null;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() foodContactApproved?: boolean;
  @IsOptional()
  @ValidateNested()
  @Type(() => PackagingPriceInputDto)
  @ApiPropertyOptional({ type: PackagingPriceInputDto })
  initialPrice?: PackagingPriceInputDto;
}

export class UpdatePackagingDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(160) @ApiPropertyOptional() name?: string;
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @ApiPropertyOptional({ type: String, nullable: true })
  material?: string | null;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() foodContactApproved?: boolean;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() isActive?: boolean;
}

export class PackagingPriceDto {
  @ApiProperty() id: string;
  @ApiProperty() unitAmount: string;
  @ApiProperty() vatRatePercent: string;
  @ApiProperty() validFrom: string;
  @ApiProperty({ type: String, nullable: true }) validTo: string | null;
  @ApiProperty({ type: String, nullable: true }) supplierName: string | null;
  @ApiProperty({ type: String, nullable: true }) sourceDocument: string | null;
}

export class PackagingDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) material: string | null;
  @ApiProperty() foodContactApproved: boolean;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: PackagingPriceDto, nullable: true }) currentPrice: PackagingPriceDto | null;
  @ApiProperty({ type: [PackagingPriceDto] }) priceHistory: PackagingPriceDto[];
}
