import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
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
import { DecimalField, MEASURE_UNITS, MONEY, QUANTITY } from '../../catalog/dto/common.js';
import { DateField, LOCAL_DATE } from '../../menus/dto/menu.dto.js';

const SIGNED_QUANTITY = /^-?\d{1,10}(\.\d{1,4})?$/;
const TEMPERATURE = /^-?\d{1,3}(\.\d)?$/;

// ── Stock ────────────────────────────────────────────────────────────────────

export class StockLotDto {
  @ApiProperty() id: string;
  @ApiProperty() lotCode: string;
  @ApiProperty({ type: String, nullable: true }) supplierName: string | null;
  @ApiProperty() receivedAt: string;
  @ApiProperty({ type: String, nullable: true }) expiryDate: string | null;
  @ApiProperty() onHand: string;
  @ApiProperty() reserved: string;
  @ApiProperty({ description: 'Net cost per canonical unit' }) unitCost: string;
  @ApiProperty() status: string;
  @ApiProperty({ type: String, nullable: true }) location: string | null;
}

export class StockItemDto {
  @ApiProperty({ type: String, nullable: true }) ingredientId: string | null;
  @ApiProperty({ type: String, nullable: true }) packagingSkuId: string | null;
  @ApiProperty() name: string;
  @ApiProperty() canonicalUnit: string;
  @ApiProperty() onHand: string;
  @ApiProperty() reserved: string;
  @ApiProperty() available: string;
  @ApiProperty({ type: [StockLotDto] }) lots: StockLotDto[];
}

export class StockMovementDto {
  @ApiProperty() id: string;
  @ApiProperty() type: string;
  @ApiProperty() quantity: string;
  @ApiProperty() itemName: string;
  @ApiProperty() canonicalUnit: string;
  @ApiProperty() lotCode: string;
  @ApiProperty({ type: String, nullable: true }) batchCode: string | null;
  @ApiProperty({ type: String, nullable: true }) reason: string | null;
  @ApiProperty() createdAt: string;
}

export class StorageLocationDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) minTempC: string | null;
  @ApiProperty({ type: String, nullable: true }) maxTempC: string | null;
  @ApiProperty() isActive: boolean;
}

export class CreateStorageLocationDto {
  @IsString() @Matches(/^[A-Z0-9-]{1,32}$/) @ApiProperty({ example: 'FRIZ-1' }) code: string;
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
  @IsOptional() @Matches(TEMPERATURE) @ApiPropertyOptional({ type: String }) minTempC?: string;
  @IsOptional() @Matches(TEMPERATURE) @ApiPropertyOptional({ type: String }) maxTempC?: string;
}

export class AdjustmentDto {
  @IsUUID() @ApiProperty() lotId: string;
  @IsIn(['ADJUST', 'WASTE']) @ApiProperty({ enum: ['ADJUST', 'WASTE'] }) type: 'ADJUST' | 'WASTE';
  @IsString()
  @Matches(SIGNED_QUANTITY)
  @ApiProperty({ description: 'Canonical units; ADJUST may be negative, WASTE is positive' })
  quantity: string;
  @IsString() @MinLength(3) @MaxLength(300) @ApiProperty() reason: string;
}

export class OpeningLotDto {
  @IsOptional() @IsUUID() @ApiPropertyOptional() ingredientId?: string;
  @IsOptional() @IsUUID() @ApiPropertyOptional() packagingSkuId?: string;
  @DecimalField(QUANTITY, '5') quantity: string;
  @IsIn(MEASURE_UNITS) @ApiProperty({ enum: MEASURE_UNITS }) unit: string;
  @DecimalField(MONEY, '4250.00', 'Net total for the whole quantity') totalNetCost: string;
  @IsString() @MinLength(1) @MaxLength(80) @ApiProperty() lotCode: string;
  @IsOptional() @Matches(LOCAL_DATE) @ApiPropertyOptional() expiryDate?: string;
  @IsOptional() @IsUUID() @ApiPropertyOptional() supplierId?: string;
  @IsOptional() @IsUUID() @ApiPropertyOptional() storageLocationId?: string;
  @IsString() @MinLength(3) @MaxLength(300) @ApiProperty() reason: string;
}

// ── Production ───────────────────────────────────────────────────────────────

export class ProductionLineDto {
  @ApiProperty() recipeVersionId: string;
  @ApiProperty() recipeName: string;
  @ApiProperty() portionTier: string;
  @ApiProperty() portions: number;
  @ApiProperty({ type: [String] }) slots: string[];
}

export class NeedDto {
  @ApiProperty({ type: String, nullable: true }) ingredientId: string | null;
  @ApiProperty({ type: String, nullable: true }) packagingSkuId: string | null;
  @ApiProperty() name: string;
  @ApiProperty() canonicalUnit: string;
  @ApiProperty() required: string;
  @ApiProperty() available: string;
  @ApiProperty() shortage: string;
}

export class BlockedSelectionDto {
  @ApiProperty() consumptionDayId: string;
  @ApiProperty() subscriptionId: string;
  @ApiProperty() date: string;
  @ApiProperty() customer: string;
  @ApiProperty() slotLabel: string;
  @ApiProperty() status: string;
  @ApiProperty({ type: String, nullable: true }) reason: string | null;
}

export class ProductionPreviewDto {
  @ApiProperty() kitchenId: string;
  @ApiProperty() date: string;
  @ApiProperty({ type: String, nullable: true }) planId: string | null;
  @ApiProperty() dayCount: number;
  @ApiProperty({ description: 'Days whose selection cutoff has not passed yet' }) notLocked: number;
  @ApiProperty({ type: [BlockedSelectionDto] }) blocked: BlockedSelectionDto[];
  @ApiProperty({ type: [ProductionLineDto] }) lines: ProductionLineDto[];
  @ApiProperty({ type: [NeedDto] }) needs: NeedDto[];
  @ApiProperty({ type: [String] }) issues: string[];
  @ApiProperty() canLock: boolean;
}

export class QualityCheckDto {
  @ApiProperty() checkName: string;
  @ApiProperty() result: string;
  @ApiProperty({ type: String, nullable: true }) measurement: string | null;
  @ApiProperty({ type: String, nullable: true }) correctiveAction: string | null;
  @ApiProperty() recordedAt: string;
}

export class BatchRequirementDto {
  @ApiProperty() name: string;
  @ApiProperty() canonicalUnit: string;
  @ApiProperty() required: string;
  @ApiProperty() reserved: string;
  @ApiProperty() consumed: string;
}

export class BatchDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() recipeVersionId: string;
  @ApiProperty() recipeName: string;
  @ApiProperty() portionTier: string;
  @ApiProperty() plannedPortions: number;
  @ApiProperty({ type: Number, nullable: true }) producedPortions: number | null;
  @ApiProperty({ type: Number, nullable: true }) wastedPortions: number | null;
  @ApiProperty() status: string;
  @ApiProperty({ type: String, nullable: true }) estimatedMaterialCost: string | null;
  @ApiProperty({ type: String, nullable: true }) actualMaterialCost: string | null;
  @ApiProperty({ type: String, nullable: true }) useByAt: string | null;
  @ApiProperty({ description: 'All requirements reserved or consumed' }) fullyCovered: boolean;
  @ApiProperty({ type: [String] }) requiredChecks: string[];
  @ApiProperty({ type: [QualityCheckDto] }) checks: QualityCheckDto[];
  @ApiProperty({ type: [BatchRequirementDto] }) requirements: BatchRequirementDto[];
  @ApiProperty({ type: [String] }) steps: string[];
  @ApiProperty({ type: String, nullable: true }) rejectedReason: string | null;
  @ApiProperty() unitCount: number;
}

export class ProductionPlanDto {
  @ApiProperty() id: string;
  @ApiProperty() kitchenId: string;
  @ApiProperty() date: string;
  @ApiProperty() lockedAt: string;
  @ApiProperty({ type: [BatchDto] }) batches: BatchDto[];
}

export class CreateProductionPlanDto {
  @IsUUID() @ApiProperty() kitchenId: string;
  @DateField('Production (dispatch) date') date: string;
}

export class CompleteBatchDto {
  @IsInt() @Min(0) @Max(10000) @ApiProperty() producedPortions: number;
  @IsInt() @Min(0) @Max(10000) @ApiProperty() wastedPortions: number;
}

export class QualityCheckInputDto {
  @IsString() @MinLength(2) @MaxLength(300) @ApiProperty() checkName: string;
  @IsIn(['PASS', 'FAIL']) @ApiProperty({ enum: ['PASS', 'FAIL'] }) result: 'PASS' | 'FAIL';
  @IsOptional() @IsString() @MaxLength(200) @ApiPropertyOptional() measurement?: string;
  @IsOptional() @IsString() @MaxLength(500) @ApiPropertyOptional() correctiveAction?: string;
}

// ── Packing ──────────────────────────────────────────────────────────────────

export class PackedUnitDto {
  @ApiProperty() code: string;
  @ApiProperty() mealName: string;
  @ApiProperty() slotLabel: string;
  @ApiProperty() consumptionDate: string;
  @ApiProperty() status: string;
  @ApiProperty({ type: [String] }) allergens: string[];
  @ApiProperty({ type: String, nullable: true }) useByAt: string | null;
  @ApiProperty() batchCode: string;
}

export class ManifestDto {
  @ApiProperty() id: string;
  @ApiProperty() deliveryDate: string;
  @ApiProperty() windowLabel: string;
  @ApiProperty() customer: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty() status: string;
  @ApiProperty() unitCount: number;
  @ApiProperty() verifiedCount: number;
  @ApiProperty({ type: [String], description: 'Customer allergen labels (packing check)' })
  customerAllergens: string[];
  @ApiProperty({ type: [PackedUnitDto] }) units: PackedUnitDto[];
}

export class ScanDto {
  @IsString()
  @Matches(/^U[0-9A-Z]{8}$/, { message: 'Neispravan kod obroka.' })
  @ApiProperty()
  code: string;
}

export class LabelDto {
  @ApiProperty() code: string;
  @ApiProperty() mealName: string;
  @ApiProperty() customer: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty() consumptionDate: string;
  @ApiProperty() deliveryDate: string;
  @ApiProperty({ type: String, nullable: true }) useByAt: string | null;
  @ApiProperty({ type: [String] }) allergens: string[];
  @ApiProperty({ type: String, nullable: true }) storage: string | null;
  @ApiProperty({ type: String, nullable: true }) reheating: string | null;
  @ApiProperty() batchCode: string;
  @ApiProperty() kitchenName: string;
}

// ── Procurement ──────────────────────────────────────────────────────────────

export class GenerateProcurementDto {
  @IsUUID() @ApiProperty() kitchenId: string;
  @DateField() fromDate: string;
  @DateField() toDate: string;
  @IsBoolean()
  @ApiProperty({ description: 'Add not-yet-locked selections as forecast' })
  includeForecast: boolean;
  @IsInt() @Min(0) @Max(100) @ApiProperty() bufferPercent: number;
}

export class ProcurementItemDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() canonicalUnit: string;
  @ApiProperty() committedDemand: string;
  @ApiProperty() forecastDemand: string;
  @ApiProperty() usableStock: string;
  @ApiProperty() incoming: string;
  @ApiProperty() buffer: string;
  @ApiProperty() shortage: string;
  @ApiProperty({ type: String, nullable: true }) supplierName: string | null;
  @ApiProperty({ type: String, nullable: true }) packQuantity: string | null;
  @ApiProperty({ type: String, nullable: true }) packUnitLabel: string | null;
  @ApiProperty({ type: String, nullable: true }) packPrice: string | null;
  @ApiProperty() proposedPacks: number;
  @ApiProperty() packs: number;
  @ApiProperty({ type: String, nullable: true }) estimatedCost: string | null;
  @ApiProperty({ type: String, nullable: true }) overrideReason: string | null;
}

export class ProcurementPlanDto {
  @ApiProperty() id: string;
  @ApiProperty() kitchenId: string;
  @ApiProperty() fromDate: string;
  @ApiProperty() toDate: string;
  @ApiProperty() status: string;
  @ApiProperty() includeForecast: boolean;
  @ApiProperty() bufferPercent: string;
  @ApiProperty({ type: String, nullable: true }) estimatedTotal: string | null;
  @ApiProperty() computedAt: string;
  @ApiProperty({ type: [String] }) notes: string[];
  @ApiProperty({ type: [ProcurementItemDto] }) items: ProcurementItemDto[];
  @ApiProperty({ type: [String] }) purchaseOrderIds: string[];
}

export class UpdateProcurementItemDto {
  @IsInt() @Min(0) @Max(100000) @ApiProperty() packs: number;
  @IsString() @MinLength(3) @MaxLength(300) @ApiProperty() reason: string;
}

export class PurchaseOrderLineDto {
  @ApiProperty() id: string;
  @ApiProperty() description: string;
  @ApiProperty() packs: number;
  @ApiProperty() packQuantity: string;
  @ApiProperty() canonicalUnit: string;
  @ApiProperty() packPrice: string;
  @ApiProperty() receivedPacks: number;
}

export class ReceiptSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty() receivedAt: string;
  @ApiProperty({ type: String, nullable: true }) documentRef: string | null;
  @ApiProperty() lineCount: number;
  @ApiProperty({ description: 'Σ actual − ordered price for received packs' })
  priceVariance: string;
}

export class PurchaseOrderDto {
  @ApiProperty() id: string;
  @ApiProperty() number: string;
  @ApiProperty() supplierName: string;
  @ApiProperty() kitchenId: string;
  @ApiProperty() status: string;
  @ApiProperty({ type: String, nullable: true }) expectedDeliveryDate: string | null;
  @ApiProperty() estimatedTotal: string;
  @ApiProperty() createdAt: string;
  @ApiProperty({ type: [PurchaseOrderLineDto] }) lines: PurchaseOrderLineDto[];
  @ApiProperty({ type: [ReceiptSummaryDto] }) receipts: ReceiptSummaryDto[];
}

export class ReceiptLineInputDto {
  @IsUUID() @ApiProperty() purchaseOrderLineId: string;
  @IsInt() @Min(0) @ApiProperty() acceptedPacks: number;
  @IsInt() @Min(0) @ApiProperty() rejectedPacks: number;
  @IsString() @MinLength(1) @MaxLength(80) @ApiProperty() lotCode: string;
  @IsOptional() @Matches(LOCAL_DATE) @ApiPropertyOptional() expiryDate?: string;
  @DecimalField(MONEY, '850.00', 'Actual net price per pack') actualPackPrice: string;
  @IsOptional() @Matches(TEMPERATURE) @ApiPropertyOptional() temperatureC?: string;
  @IsOptional() @IsString() @MaxLength(300) @ApiPropertyOptional() qualityNote?: string;
  @IsOptional() @IsUUID() @ApiPropertyOptional() storageLocationId?: string;
}

export class ReceiveGoodsDto {
  @IsOptional() @IsString() @MaxLength(120) @ApiPropertyOptional() documentRef?: string;
  @IsOptional() @IsString() @MaxLength(1000) @ApiPropertyOptional() notes?: string;
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReceiptLineInputDto)
  @ApiProperty({ type: [ReceiptLineInputDto] })
  lines: ReceiptLineInputDto[];
}

export class SendPurchaseOrderDto {
  @IsOptional() @Matches(LOCAL_DATE) @ApiPropertyOptional() expectedDeliveryDate?: string;
}

// ── Traceability ─────────────────────────────────────────────────────────────

export class TraceCustomerDto {
  @ApiProperty() customer: string;
  @ApiProperty({ type: String, nullable: true, description: 'Only with customers.read' })
  email: string | null;
  @ApiProperty() orderNumber: string;
  @ApiProperty() consumptionDate: string;
  @ApiProperty() deliveryDate: string;
  @ApiProperty() unitCode: string;
}

export class TraceBatchDto {
  @ApiProperty() code: string;
  @ApiProperty() recipeName: string;
  @ApiProperty() productionDate: string;
  @ApiProperty() status: string;
  @ApiProperty() consumedQuantity: string;
  @ApiProperty({ type: [TraceCustomerDto] }) customers: TraceCustomerDto[];
}

export class LotTraceDto {
  @ApiProperty() lotId: string;
  @ApiProperty() lotCode: string;
  @ApiProperty() itemName: string;
  @ApiProperty() canonicalUnit: string;
  @ApiProperty({ type: String, nullable: true }) supplierName: string | null;
  @ApiProperty() receivedAt: string;
  @ApiProperty({ type: String, nullable: true }) expiryDate: string | null;
  @ApiProperty() status: string;
  @ApiProperty({ type: [TraceBatchDto] }) batches: TraceBatchDto[];
}

export class TraceLotUseDto {
  @ApiProperty() lotId: string;
  @ApiProperty() lotCode: string;
  @ApiProperty() itemName: string;
  @ApiProperty() canonicalUnit: string;
  @ApiProperty({ type: String, nullable: true }) supplierName: string | null;
  @ApiProperty({ type: String, nullable: true }) expiryDate: string | null;
  @ApiProperty() quantity: string;
}

export class UnitTraceDto {
  @ApiProperty() code: string;
  @ApiProperty() status: string;
  @ApiProperty() mealName: string;
  @ApiProperty() batchCode: string;
  @ApiProperty() productionDate: string;
  @ApiProperty() consumptionDate: string;
  @ApiProperty({ type: [TraceLotUseDto] }) lots: TraceLotUseDto[];
}

export class LotSearchResultDto {
  @ApiProperty() lotId: string;
  @ApiProperty() lotCode: string;
  @ApiProperty() itemName: string;
  @ApiProperty({ type: String, nullable: true }) supplierName: string | null;
  @ApiProperty() receivedAt: string;
}

export class QuarantineLotDto {
  @IsString() @MinLength(3) @MaxLength(500) @ApiProperty() reason: string;
}
