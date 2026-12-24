import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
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
  ValidateNested,
} from 'class-validator';
import {
  CALORIE_TIERS,
  DecimalField,
  MONEY,
  OptionalDecimalField,
  PORTION_TIERS,
} from '../../catalog/dto/common.js';
import {
  DELIVERY_MODES,
  OFFERED_DAYS_PER_WEEK,
  OFFERED_DELIVERY_MODES,
  ProgramDto,
} from '../../menus/dto/menu.dto.js';
import { PRICE_GROUPS, type TPriceGroup } from '../calc/price-group.js';

export const PACKAGE_STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'] as const;
export const PACKAGE_KINDS = ['FULL_DAY', 'PARTIAL'] as const;
export const PRICE_BOOK_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export const PROMOTION_KINDS = ['PERCENT', 'FIXED'] as const;
export const MARGIN_STATUSES = ['OK', 'BELOW_MIN', 'LOSS', 'COST_UNKNOWN'] as const;
const PERCENT = /^\d{1,3}(\.\d{1,2})?$/;
const DAYS_PER_WEEK = OFFERED_DAYS_PER_WEEK;

type TOffered = (typeof OFFERED_DELIVERY_MODES)[number];
type TCalorieTier = (typeof CALORIE_TIERS)[number];

// ── Packages and durations ───────────────────────────────────────────────────

export class PackageSlotInputDto {
  @IsUUID() @ApiProperty() mealSlotId: string;
  @IsInt() @Min(1) @Max(3) @ApiProperty() quantity: number;
}

export class SavePackageDto {
  @IsString() @Matches(/^[A-Z][A-Z0-9_]{1,39}$/) @ApiProperty({ example: 'TRIO' }) code: string;
  @IsString() @MinLength(2) @MaxLength(80) @ApiProperty() name: string;
  @IsString() @MaxLength(500) @ApiProperty() description: string;
  @IsIn(PACKAGE_STATUSES) @ApiProperty({ enum: PACKAGE_STATUSES }) status: string;
  @IsIn(PACKAGE_KINDS) @ApiProperty({ enum: PACKAGE_KINDS }) kind: (typeof PACKAGE_KINDS)[number];
  @IsInt() @Min(0) @Max(1000) @ApiProperty() displayRank: number;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => PackageSlotInputDto)
  @ApiProperty({ type: [PackageSlotInputDto] })
  slots: PackageSlotInputDto[];
}

export class PackageSlotDto {
  @ApiProperty() mealSlotId: string;
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty() quantity: number;
}

export class PackageDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty() description: string;
  @ApiProperty({ enum: PACKAGE_STATUSES }) status: string;
  @ApiProperty({ enum: PACKAGE_KINDS }) kind: (typeof PACKAGE_KINDS)[number];
  @ApiProperty() displayRank: number;
  @ApiProperty({ type: [PackageSlotDto] }) slots: PackageSlotDto[];
  @ApiProperty({ description: 'Meals per consumption day' }) mealsPerDay: number;
}

export class SaveDurationDto {
  @IsString() @Matches(/^[A-Z][A-Z0-9_]{1,31}$/) @ApiProperty({ example: 'D10' }) code: string;
  @IsString() @MinLength(2) @MaxLength(60) @ApiProperty() label: string;
  @IsInt()
  @Min(1)
  @Max(60)
  @ApiProperty({
    description: 'Meal days of a fixed plan; for a weekly plan the server sets weeks × 7',
  })
  consumptionDays: number;
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(8)
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Weekly plan (ADR 029): meal days = weeks × days per week (5 or 7)',
  })
  weeks?: number | null;
  @IsBoolean() @ApiProperty() isTrial: boolean;
  @IsInt() @Min(0) @Max(1000) @ApiProperty() sortOrder: number;
  @IsBoolean() @ApiProperty() isActive: boolean;
}

export class DurationDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty() consumptionDays: number;
  @ApiProperty({ type: Number, nullable: true, description: 'Weekly plan: number of weeks' })
  weeks: number | null;
  @ApiProperty() isTrial: boolean;
  @ApiProperty() sortOrder: number;
  @ApiProperty() isActive: boolean;
}

// ── Delivery settings ────────────────────────────────────────────────────────

export class ServiceAreaDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() cityId: string;
  @ApiProperty() cityName: string;
  @ApiProperty() status: string;
}

export class DeliveryWindowDto {
  @ApiProperty() id: string;
  @ApiProperty() startMinute: number;
  @ApiProperty() endMinute: number;
  @ApiProperty({ example: '18:00–20:00' }) label: string;
  @ApiProperty({ description: '0 = on the consumption day, -1 = the evening before' })
  dayOffset: number;
  @ApiProperty({ type: [Number] }) weekdays: number[];
  @ApiProperty() maxStops: number;
  @ApiProperty() isActive: boolean;
}

export class DeliveryPeriodDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: DELIVERY_MODES }) mode: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty() sortOrder: number;
  @ApiProperty({ type: [String] }) slotIds: string[];
  @ApiProperty({ type: [String] }) slotLabels: string[];
  @ApiProperty({ type: [DeliveryWindowDto] }) windows: DeliveryWindowDto[];
}

export class DeliveryModeSettingDto {
  @ApiProperty({ enum: DELIVERY_MODES }) mode: string;
  @ApiProperty() label: string;
  @ApiProperty() configured: boolean;
  @ApiProperty() isEnabled: boolean;
  @ApiProperty() minHoldingHours: number;
  @ApiProperty() orderLeadHours: number;
  @ApiProperty() description: string;
  @ApiProperty() storageNote: string;
}

export class DeliverySettingsDto {
  @ApiProperty({ type: ServiceAreaDto }) serviceArea: ServiceAreaDto;
  @ApiProperty({ type: [DeliveryModeSettingDto] }) modes: DeliveryModeSettingDto[];
  @ApiProperty({ type: [DeliveryPeriodDto] }) periods: DeliveryPeriodDto[];
}

export class SaveModeSettingDto {
  @IsBoolean() @ApiProperty() isEnabled: boolean;
  @IsInt() @Min(1) @Max(240) @ApiProperty() minHoldingHours: number;
  @IsInt() @Min(0) @Max(336) @ApiProperty() orderLeadHours: number;
  @IsString() @MinLength(3) @MaxLength(500) @ApiProperty() description: string;
  @IsString() @MinLength(3) @MaxLength(500) @ApiProperty() storageNote: string;
}

export class SavePeriodDto {
  @IsIn(OFFERED_DELIVERY_MODES) @ApiProperty({ enum: OFFERED_DELIVERY_MODES }) mode: TOffered;
  @IsString() @Matches(/^[A-Z][A-Z0-9_]{1,31}$/) @ApiProperty({ example: 'MORNING' }) code: string;
  @IsString() @MinLength(2) @MaxLength(80) @ApiProperty() name: string;
  @IsInt() @Min(0) @Max(1000) @ApiProperty() sortOrder: number;
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  @ApiProperty({ type: [String] })
  slotIds: string[];
}

export class SaveWindowDto {
  @IsUUID() @ApiProperty() deliveryPeriodId: string;
  @IsInt() @Min(0) @Max(1380) @ApiProperty({ example: 1080 }) startMinute: number;
  @IsInt() @Min(60) @Max(1440) @ApiProperty({ example: 1200 }) endMinute: number;
  @IsIn([-1, 0]) @ApiProperty({ enum: [-1, 0] }) dayOffset: number;
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  @ApiProperty({ type: [Number] })
  weekdays: number[];
  @IsInt() @Min(1) @Max(10000) @ApiProperty() maxStops: number;
  @IsBoolean() @ApiProperty() isActive: boolean;
}

// ── Cost assumptions ─────────────────────────────────────────────────────────

export class CreateCostAssumptionDto {
  @IsDateString() @ApiProperty({ description: 'Not in the past' }) effectiveFrom: string;
  @DecimalField(MONEY, '45.00') laborPerMeal: string;
  @DecimalField(MONEY, '8.00') energyPerMeal: string;
  @DecimalField(MONEY, '10.00') packingPerMeal: string;
  @DecimalField(MONEY, '180.00') deliveryCostPerDrop: string;
  @DecimalField(PERCENT, '2.00') paymentFeePercent: string;
  @DecimalField(PERCENT, '4.00') wasteAllowancePercent: string;
  @DecimalField(MONEY, '35.00') overheadPerMeal: string;
  @DecimalField(PERCENT, '25.00') minContributionMarginPercent: string;
  @IsOptional() @IsString() @MaxLength(500) @ApiPropertyOptional() note?: string;
}

export class CostAssumptionDto {
  @ApiProperty() id: string;
  @ApiProperty() kitchenId: string;
  @ApiProperty() effectiveFrom: string;
  @ApiProperty() laborPerMeal: string;
  @ApiProperty() energyPerMeal: string;
  @ApiProperty() packingPerMeal: string;
  @ApiProperty() deliveryCostPerDrop: string;
  @ApiProperty() paymentFeePercent: string;
  @ApiProperty() wasteAllowancePercent: string;
  @ApiProperty() overheadPerMeal: string;
  @ApiProperty() minContributionMarginPercent: string;
  @ApiProperty({ type: String, nullable: true }) note: string | null;
  @ApiProperty() createdAt: string;
  @ApiProperty() isCurrent: boolean;
}

// ── Price books ──────────────────────────────────────────────────────────────

export class MarginDto {
  @ApiProperty({ enum: MARGIN_STATUSES }) status: (typeof MARGIN_STATUSES)[number];
  @ApiProperty() mealCount: number;
  @ApiProperty() dropCount: number;
  @ApiProperty() net: string;
  @ApiProperty() vat: string;
  @ApiProperty({ type: String, nullable: true }) material: string | null;
  @ApiProperty({ type: String, nullable: true }) waste: string | null;
  @ApiProperty({ type: String, nullable: true }) preparation: string | null;
  @ApiProperty({ type: String, nullable: true }) packing: string | null;
  @ApiProperty({ type: String, nullable: true }) delivery: string | null;
  @ApiProperty({ type: String, nullable: true }) payment: string | null;
  @ApiProperty({ type: String, nullable: true }) variableCost: string | null;
  @ApiProperty({ type: String, nullable: true }) contribution: string | null;
  @ApiProperty({ type: String, nullable: true }) contributionPercent: string | null;
  @ApiProperty({ type: String, nullable: true }) overhead: string | null;
  @ApiProperty({ type: String, nullable: true }) operatingMargin: string | null;
  @ApiProperty({ type: String, nullable: true }) minContributionPercent: string | null;
  @ApiProperty({ type: String, nullable: true }) minGross: string | null;
}

export class PackagePriceDto {
  @ApiProperty({ enum: PRICE_GROUPS }) priceGroup: TPriceGroup;
  @ApiProperty() id: string;
  @ApiProperty() packageTemplateId: string;
  @ApiProperty() packageName: string;
  @ApiProperty() durationId: string;
  @ApiProperty() durationLabel: string;
  @ApiProperty() consumptionDays: number;
  @ApiProperty({ enum: PORTION_TIERS }) portionTier: string;
  @ApiProperty({ enum: DELIVERY_MODES }) deliveryMode: string;
  @ApiProperty() daysPerWeek: number;
  @ApiProperty() grossAmount: string;
  @ApiProperty() vatRatePercent: string;
  @ApiProperty({ type: MarginDto }) margin: MarginDto;
}

export class ZoneSurchargeDto {
  @ApiProperty() deliveryZoneId: string;
  @ApiProperty() zoneName: string;
  @ApiProperty({ type: String, nullable: true }) amountPerDrop: string | null;
}

export class ReferenceCostDto {
  @ApiProperty({ enum: PRICE_GROUPS }) priceGroup: TPriceGroup;
  @ApiProperty() slotCode: string;
  @ApiProperty() slotLabel: string;
  @ApiProperty({ enum: PORTION_TIERS }) tier: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Average material cost of the meals on the menu',
  })
  cost: string | null;
  @ApiProperty() recipeCount: number;
}

export class CostBasisDto {
  @ApiProperty({ type: String, nullable: true }) kitchenName: string | null;
  @ApiProperty({ type: String, nullable: true }) assumptionsEffectiveFrom: string | null;
  @ApiProperty({ type: [ReferenceCostDto] }) referenceCosts: ReferenceCostDto[];
  @ApiProperty() asOf: string;
}

export class MarginSummaryDto {
  @ApiProperty() ok: number;
  @ApiProperty() belowMin: number;
  @ApiProperty() loss: number;
  @ApiProperty() unknown: number;
}

export class PriceBookSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty() cityId: string;
  @ApiProperty() cityName: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: PRICE_BOOK_STATUSES }) status: string;
  @ApiProperty({ type: String, nullable: true }) effectiveFrom: string | null;
  @ApiProperty({ type: String, nullable: true }) effectiveTo: string | null;
  @ApiProperty() isCurrent: boolean;
  @ApiProperty() priceCount: number;
  @ApiProperty({ type: String, nullable: true }) publishedAt: string | null;
}

export class PriceBookDetailDto extends PriceBookSummaryDto {
  @ApiProperty() defaultVatRatePercent: string;
  @ApiProperty({ type: String, nullable: true }) notes: string | null;
  @ApiProperty({ type: String, nullable: true }) publishOverrideReason: string | null;
  @ApiProperty({ type: [PackagePriceDto] }) prices: PackagePriceDto[];
  @ApiProperty({ type: [ZoneSurchargeDto] }) surcharges: ZoneSurchargeDto[];
  @ApiProperty({ type: CostBasisDto }) costBasis: CostBasisDto;
  @ApiProperty({ type: MarginSummaryDto }) marginSummary: MarginSummaryDto;
}

export class CreatePriceBookDto {
  @IsUUID() @ApiProperty() cityId: string;
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
  @DecimalField(PERCENT, '20.00', 'Default VAT % (set by the accountant)')
  defaultVatRatePercent: string;
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ description: 'Copy prices from this book' })
  cloneFromId?: string;
}

export class UpdatePriceBookDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) @ApiPropertyOptional() name?: string;
  @OptionalDecimalField(PERCENT, '20.00') defaultVatRatePercent?: string;
  @IsOptional() @IsString() @MaxLength(1000) @ApiPropertyOptional() notes?: string;
}

export class PackagePriceInputDto {
  @IsUUID() @ApiProperty() packageTemplateId: string;
  @IsUUID() @ApiProperty() durationId: string;
  @IsIn(CALORIE_TIERS) @ApiProperty({ enum: CALORIE_TIERS }) portionTier: TCalorieTier;
  @IsIn(OFFERED_DELIVERY_MODES)
  @ApiProperty({ enum: OFFERED_DELIVERY_MODES })
  deliveryMode: TOffered;
  @IsIn(DAYS_PER_WEEK) @ApiProperty({ enum: DAYS_PER_WEEK }) daysPerWeek: 5 | 7;
  @IsOptional()
  @IsIn(PRICE_GROUPS)
  @ApiPropertyOptional({ enum: PRICE_GROUPS, description: 'Defaults to STANDARD' })
  priceGroup?: TPriceGroup;
  @DecimalField(MONEY, '8990.00', 'Gross RSD for the whole package') grossAmount: string;
  @OptionalDecimalField(PERCENT, '20.00', 'Defaults to the book VAT rate') vatRatePercent?: string;
}

export class FillPricesDto {
  @DecimalField(PERCENT, '35.00', 'Contribution margin; never below the kitchen minimum')
  targetMarginPercent: string;
  @OptionalDecimalField(PERCENT, '5.00', 'Off plans of three weeks or longer')
  longPlanDiscountPercent?: string;
  @IsBoolean()
  @ApiProperty({ description: 'Also replace prices already in the book' })
  overwrite: boolean;
}

export class SetZoneSurchargeDto {
  @DecimalField(MONEY, '0.00', 'Gross RSD per drop') amountPerDrop: string;
}

export class PublishPriceBookDto {
  @IsDateString() @ApiProperty({ description: 'Now or in the future' }) effectiveFrom: string;
  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  @ApiPropertyOptional({ description: 'Required (with permission) when margins are below minimum' })
  overrideReason?: string;
}

// ── Promotions ───────────────────────────────────────────────────────────────

export class SavePromotionDto {
  @IsString() @Matches(/^[A-Z0-9-]{3,32}$/) @ApiProperty({ example: 'PROBA10' }) code: string;
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
  @IsIn(PROMOTION_KINDS) @ApiProperty({ enum: PROMOTION_KINDS }) kind: 'PERCENT' | 'FIXED';
  @DecimalField(MONEY, '10.00') value: string;
  @OptionalDecimalField(MONEY, '1000.00') maxDiscountAmount?: string | null;
  @OptionalDecimalField(MONEY, '3000.00') minSubtotal?: string | null;
  @IsDateString() @ApiProperty() validFrom: string;
  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ type: String, nullable: true })
  validTo?: string | null;
  @IsBoolean() @ApiProperty() isActive: boolean;
  @IsBoolean() @ApiProperty() firstOrderOnly: boolean;
  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ type: Number, nullable: true })
  maxRedemptions?: number | null;
  @IsInt() @Min(1) @Max(100) @ApiProperty() perCustomerLimit: number;
}

export class PromotionDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: PROMOTION_KINDS }) kind: string;
  @ApiProperty() value: string;
  @ApiProperty({ type: String, nullable: true }) maxDiscountAmount: string | null;
  @ApiProperty({ type: String, nullable: true }) minSubtotal: string | null;
  @ApiProperty() validFrom: string;
  @ApiProperty({ type: String, nullable: true }) validTo: string | null;
  @ApiProperty() isActive: boolean;
  @ApiProperty() firstOrderOnly: boolean;
  @ApiProperty({ type: Number, nullable: true }) maxRedemptions: number | null;
  @ApiProperty() perCustomerLimit: number;
}

// ── Customer plan options ────────────────────────────────────────────────────

export class PlanPackageDto extends PackageDto {
  @ApiProperty({ type: String, nullable: true, description: 'Lowest published gross price' })
  fromPrice: string | null;
}

export class PlanModeDto {
  @ApiProperty({ enum: DELIVERY_MODES }) mode: string;
  @ApiProperty() label: string;
  @ApiProperty() description: string;
  @ApiProperty() storageNote: string;
  @ApiProperty() available: boolean;
  @ApiProperty({ type: String, nullable: true }) unavailableReason: string | null;
}

export class PlanWindowDto {
  @ApiProperty() id: string;
  @ApiProperty() label: string;
  @ApiProperty() dayOffset: number;
  @ApiProperty({ type: [Number] }) weekdays: number[];
}

export class PlanPeriodDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: DELIVERY_MODES }) mode: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: [String] }) slotCodes: string[];
  @ApiProperty({ type: [PlanWindowDto] }) windows: PlanWindowDto[];
}

export class PriceCellDto {
  @ApiProperty({ enum: PRICE_GROUPS }) priceGroup: TPriceGroup;
  @ApiProperty() packageTemplateId: string;
  @ApiProperty() durationId: string;
  @ApiProperty({ enum: PORTION_TIERS }) portionTier: string;
  @ApiProperty({ enum: DELIVERY_MODES }) deliveryMode: string;
  @ApiProperty() daysPerWeek: number;
  @ApiProperty({ description: 'Days with meals this price covers (ADR 029)' }) mealDays: number;
  @ApiProperty() grossAmount: string;
}

export class PlanOptionsDto {
  @ApiProperty() available: boolean;
  @ApiProperty({ type: String, nullable: true }) message: string | null;
  @ApiProperty({ type: String, nullable: true }) cityName: string | null;
  @ApiProperty({ type: String, nullable: true }) priceBookName: string | null;
  @ApiProperty({ type: [ProgramDto] }) programs: ProgramDto[];
  @ApiProperty({ type: [PlanPackageDto] }) packages: PlanPackageDto[];
  @ApiProperty({ type: [DurationDto] }) durations: DurationDto[];
  @ApiProperty({ type: [PlanModeDto] }) modes: PlanModeDto[];
  @ApiProperty({ type: [PlanPeriodDto] }) periods: PlanPeriodDto[];
  @ApiProperty({ type: [PriceCellDto], description: 'Published combinations (prices are gross)' })
  prices: PriceCellDto[];
}

export class PublicPlanPriceDto {
  @ApiProperty({ enum: PRICE_GROUPS }) priceGroup: TPriceGroup;
  @ApiProperty() durationLabel: string;
  @ApiProperty() consumptionDays: number;
  @ApiProperty({ enum: PORTION_TIERS }) portionTier: string;
  @ApiProperty({ enum: DELIVERY_MODES }) deliveryMode: string;
  @ApiProperty() daysPerWeek: number;
  @ApiProperty() grossAmount: string;
  @ApiProperty() perDay: string;
}

export class PublicPlanDto {
  @ApiProperty({ enum: PACKAGE_KINDS }) kind: (typeof PACKAGE_KINDS)[number];
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty() description: string;
  @ApiProperty({ type: [PackageSlotDto] }) slots: PackageSlotDto[];
  @ApiProperty({ type: [PublicPlanPriceDto] }) prices: PublicPlanPriceDto[];
}

export class PublicWindowDto {
  @ApiProperty() startMinute: number;
  @ApiProperty() endMinute: number;
  @ApiProperty({ description: '−1 = the evening before, 0 = the day of the meals' })
  dayOffset: number;
}

export class PublicPlansDto {
  @ApiProperty() cityName: string;
  @ApiProperty({ type: String, nullable: true }) effectiveFrom: string | null;
  @ApiProperty({ type: [PublicPlanDto] }) plans: PublicPlanDto[];
  @ApiProperty({ type: [PlanModeDto] }) modes: PlanModeDto[];
  @ApiProperty({ type: [PublicWindowDto], description: 'Windows of the daily delivery' })
  windows: PublicWindowDto[];
}

// ── Quotes ───────────────────────────────────────────────────────────────────

export class CreateQuoteDto {
  @IsUUID() @ApiProperty() addressId: string;
  @IsUUID() @ApiProperty() packageTemplateId: string;
  @IsUUID() @ApiProperty() durationId: string;
  @IsIn(CALORIE_TIERS) @ApiProperty({ enum: CALORIE_TIERS }) portionTier: TCalorieTier;
  @IsIn(OFFERED_DELIVERY_MODES)
  @ApiProperty({ enum: OFFERED_DELIVERY_MODES })
  deliveryMode: TOffered;
  @IsIn(DAYS_PER_WEEK) @ApiProperty({ enum: DAYS_PER_WEEK }) daysPerWeek: 5 | 7;
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({ type: String, nullable: true })
  programId?: string | null;
  @IsObject()
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'Delivery period id → window id',
  })
  windows: Record<string, string>;
  @IsOptional()
  @IsString()
  @MaxLength(32)
  @ApiPropertyOptional({ type: String, nullable: true })
  promoCode?: string | null;
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Datum je u obliku GGGG-MM-DD.' })
  @ApiPropertyOptional({
    description: 'Start no earlier than this date (renewal continues after the current plan)',
  })
  startOn?: string;
}

export class QuoteLineDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty({ description: 'Gross RSD; discounts are negative' }) amount: string;
}

export class QuoteDeliveryDto {
  @ApiProperty() deliveryDate: string;
  @ApiProperty() windowLabel: string;
  @ApiProperty() periodName: string;
  @ApiProperty({ type: [String] }) consumptionDates: string[];
}

export class QuoteMessageDto {
  @ApiProperty() code: string;
  @ApiProperty() message: string;
}

export class QuoteNutritionDto {
  @ApiProperty({ description: 'Planned energy of the package per day' }) kcal: number;
  @ApiProperty() proteinG: number;
  @ApiProperty() carbsG: number;
  @ApiProperty() fatG: number;
}

export class QuoteDto {
  @ApiProperty() id: string;
  @ApiProperty() createdAt: string;
  @ApiProperty() expiresAt: string;
  @ApiProperty() currency: string;
  @ApiProperty() priceBookName: string;
  @ApiProperty() packageName: string;
  @ApiProperty() durationLabel: string;
  @ApiPropertyOptional({ description: 'One-day trial (ADR 029): not renewed' }) isTrial?: boolean;
  @ApiProperty({ enum: PORTION_TIERS }) portionTier: string;
  @ApiPropertyOptional({ description: 'Portion size in words (absent on quotes before ADR 038)' })
  portionLabel?: string;
  @ApiPropertyOptional({ type: QuoteNutritionDto }) dailyNutrition?: QuoteNutritionDto;
  @ApiProperty({ enum: DELIVERY_MODES }) deliveryMode: string;
  @ApiProperty() deliveryModeLabel: string;
  @ApiProperty() daysPerWeek: number;
  @ApiProperty({ type: String, nullable: true }) programName: string | null;
  @ApiProperty() addressLabel: string;
  @ApiProperty() consumptionDays: number;
  @ApiProperty() mealCount: number;
  @ApiProperty() dropCount: number;
  @ApiProperty() firstConsumptionDate: string;
  @ApiProperty() lastConsumptionDate: string;
  @ApiProperty() firstDeliveryDate: string;
  @ApiProperty({ type: [QuoteLineDto] }) lines: QuoteLineDto[];
  @ApiProperty() packageAmount: string;
  @ApiProperty() deliverySurcharge: string;
  @ApiProperty() discountAmount: string;
  @ApiProperty() totalAmount: string;
  @ApiProperty() netAmount: string;
  @ApiProperty() vatAmount: string;
  @ApiProperty() vatRatePercent: string;
  @ApiProperty() perDay: string;
  @ApiProperty() perMeal: string;
  @ApiProperty({ type: [QuoteDeliveryDto] }) deliveries: QuoteDeliveryDto[];
  @ApiProperty({ type: [QuoteMessageDto] }) warnings: QuoteMessageDto[];
  @ApiProperty({ type: [QuoteMessageDto] }) blockers: QuoteMessageDto[];
  @ApiProperty({ description: 'No blockers: checkout may start (Phase 4).' })
  canProceedToCheckout: boolean;
}

export class QuoteValidationDto {
  @ApiProperty() valid: boolean;
  @ApiProperty({ type: [QuoteMessageDto] }) reasons: QuoteMessageDto[];
}
