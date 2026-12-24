import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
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
import {
  DateField,
  DELIVERY_MODES,
  LOCAL_DATE,
  MenuOptionDto,
  OFFERED_DELIVERY_MODES,
} from '../../menus/dto/menu.dto.js';
import { RenewalBannerDto } from './renewal.dto.js';

export const DAY_STATUSES = [
  'SCHEDULED',
  'LOCKED',
  'IN_PRODUCTION',
  'PACKED',
  'SKIPPED',
  'CANCELLED',
] as const;
export const SELECTION_STATUSES = [
  'PENDING_MENU',
  'SELECTED',
  'ACTION_REQUIRED',
  'SAFETY_REVIEW',
] as const;
export const SELECTION_SOURCES = ['CUSTOMER', 'DEFAULT', 'STAFF'] as const;
export const CHANGE_CATEGORIES = [
  'MEAL_SELECTION',
  'SKIP_DAY',
  'DELIVERY_WINDOW',
  'ADDRESS',
  'SAFETY_REVIEW',
  'OTHER',
] as const;
export const CUSTOMER_CHANGE_CATEGORIES = [
  'MEAL_SELECTION',
  'SKIP_DAY',
  'DELIVERY_WINDOW',
  'ADDRESS',
  'OTHER',
] as const;
export const CHANGE_STATUSES = ['PENDING_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;
export const CUTOFF_OPERATIONS = [
  'MEAL_SELECTION',
  'SKIP_DAY',
  'DELIVERY_WINDOW_CHANGE',
  'ADDRESS_CHANGE',
] as const;

export class DeliveryInfoDto {
  @ApiProperty() deliveryDate: string;
  @ApiProperty({ example: '18:00–20:00' }) windowLabel: string;
  @ApiProperty({ type: [String] }) consumptionDates: string[];
  @ApiProperty({ type: String, nullable: true, description: 'Shipment status once planned' })
  status: string | null;
}

export class SelectionDto {
  @ApiProperty() id: string;
  @ApiProperty() slotCode: string;
  @ApiProperty() slotLabel: string;
  @ApiProperty() quantity: number;
  @ApiProperty() portionTier: string;
  @ApiProperty({ enum: SELECTION_STATUSES }) status: (typeof SELECTION_STATUSES)[number];
  @ApiProperty({ enum: SELECTION_SOURCES }) source: (typeof SELECTION_SOURCES)[number];
  @ApiProperty({ type: String, nullable: true }) reason: string | null;
  @ApiProperty({ type: String, nullable: true }) menuOptionId: string | null;
  @ApiProperty({ type: String, nullable: true }) mealName: string | null;
  @ApiProperty({ description: 'Send back as expectedVersion when changing' }) version: number;
}

export class CalendarDayDto {
  @ApiProperty() id: string;
  @ApiProperty() subscriptionId: string;
  @ApiProperty() date: string;
  @ApiProperty({ enum: DAY_STATUSES }) status: (typeof DAY_STATUSES)[number];
  @ApiProperty() selectionCutoffAt: string;
  @ApiProperty() skipCutoffAt: string;
  @ApiProperty() canEdit: boolean;
  @ApiProperty() canSkip: boolean;
  @ApiProperty() canUnskip: boolean;
  @ApiProperty() needsAction: boolean;
  @ApiProperty({ type: [DeliveryInfoDto] }) deliveries: DeliveryInfoDto[];
  @ApiProperty({ type: [SelectionDto] }) selections: SelectionDto[];
}

export class SubscriptionSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty() status: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty() packageName: string;
  @ApiProperty() portionTier: string;
  @ApiProperty({ enum: DELIVERY_MODES }) deliveryMode: string;
  @ApiProperty() daysPerWeek: number;
  @ApiProperty() purchasedDays: number;
  @ApiProperty({ description: 'Scheduled days not yet locked' }) upcomingDays: number;
  @ApiProperty({ description: 'Locked (in preparation or delivered) days' }) lockedDays: number;
  @ApiProperty() skippedDays: number;
  @ApiProperty({ description: 'Entitlements not yet placed on a day' }) unscheduledDays: number;
  @ApiProperty() startDate: string;
  @ApiProperty({ type: String, nullable: true }) lastDate: string | null;
}

export class CalendarDto {
  @ApiProperty({ type: [SubscriptionSummaryDto] }) subscriptions: SubscriptionSummaryDto[];
  @ApiProperty({ type: [CalendarDayDto] }) days: CalendarDayDto[];
}

export class NextCutoffDto {
  @ApiProperty() date: string;
  @ApiProperty() cutoffAt: string;
}

export class OverviewDto {
  @ApiProperty({ type: SubscriptionSummaryDto, nullable: true })
  subscription: SubscriptionSummaryDto | null;
  @ApiProperty({ type: NextCutoffDto, nullable: true }) nextCutoff: NextCutoffDto | null;
  @ApiProperty({ type: DeliveryInfoDto, nullable: true }) nextDelivery: DeliveryInfoDto | null;
  @ApiProperty() actionRequired: number;
  @ApiProperty({ type: String, nullable: true, description: 'Unpaid order awaiting payment' })
  pendingOrderId: string | null;
  @ApiProperty({
    type: RenewalBannerDto,
    nullable: true,
    description: 'The plan ends soon and is not renewed yet (ADR 030)',
  })
  renewal: RenewalBannerDto | null;
}

export class DaySlotOptionsDto {
  @ApiProperty() slotCode: string;
  @ApiProperty() slotLabel: string;
  @ApiProperty({ description: 'Slots of one kind share their dishes (both snacks, ADR 041)' })
  mealCategory: string;
  @ApiProperty() selectionId: string;
  @ApiProperty() selectionVersion: number;
  @ApiProperty({ type: String, nullable: true }) selectedOptionId: string | null;
  @ApiProperty({ type: [MenuOptionDto] }) options: MenuOptionDto[];
}

export class DayOptionsDto {
  @ApiProperty({ type: CalendarDayDto }) day: CalendarDayDto;
  @ApiProperty() menuPublished: boolean;
  @ApiProperty({ type: [DaySlotOptionsDto] }) slots: DaySlotOptionsDto[];
}

export class CalendarQueryDto {
  @IsOptional() @Matches(LOCAL_DATE) @ApiPropertyOptional() from?: string;
  @IsOptional() @Matches(LOCAL_DATE) @ApiPropertyOptional() to?: string;
}

export class SelectMealDto {
  @IsUUID() @ApiProperty() menuOptionId: string;
  @IsInt() @Min(1) @ApiProperty() expectedVersion: number;
}

export class CreateChangeRequestDto {
  @IsIn(CUSTOMER_CHANGE_CATEGORIES)
  @ApiProperty({ enum: CUSTOMER_CHANGE_CATEGORIES })
  category: (typeof CUSTOMER_CHANGE_CATEGORIES)[number];
  @IsOptional() @IsUUID() @ApiPropertyOptional() consumptionDayId?: string;
  @IsOptional()
  @IsObject()
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  payload?: Record<string, unknown>;
  @IsString() @MinLength(3) @MaxLength(1000) @ApiProperty() message: string;
}

export class ChangeRequestDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: CHANGE_CATEGORIES }) category: string;
  @ApiProperty({ enum: CHANGE_STATUSES }) status: string;
  @ApiProperty({ type: String, nullable: true }) date: string | null;
  @ApiProperty({ type: String, nullable: true }) message: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true }) payload: Record<string, unknown>;
  @ApiProperty({ type: String, nullable: true }) decisionReason: string | null;
  @ApiProperty() createdAt: string;
  @ApiProperty({ type: String, nullable: true }) decidedAt: string | null;
}

// ── Admin ────────────────────────────────────────────────────────────────────

export class AdminChangeRequestDto extends ChangeRequestDto {
  @ApiProperty() customerEmail: string;
  @ApiProperty() subscriptionId: string;
  @ApiProperty({ type: String, nullable: true }) consumptionDayId: string | null;
}

export class DecideChangeRequestDto {
  @IsIn(['APPROVE', 'REJECT']) @ApiProperty({ enum: ['APPROVE', 'REJECT'] }) decision:
    | 'APPROVE'
    | 'REJECT';
  @IsString() @MinLength(3) @MaxLength(500) @ApiProperty() reason: string;
}

export class StaffSelectDto {
  @IsUUID() @ApiProperty() menuOptionId: string;
  @IsString() @MinLength(3) @MaxLength(500) @ApiProperty() reason: string;
}

export class AdminSubscriptionSummaryDto extends SubscriptionSummaryDto {
  @ApiProperty() customerEmail: string;
  @ApiProperty({ type: String, nullable: true }) customerName: string | null;
  @ApiProperty() kitchenName: string;
  @ApiProperty() actionRequired: number;
}

export class EntitlementEntryDto {
  @ApiProperty() id: string;
  @ApiProperty() type: string;
  @ApiProperty() quantity: number;
  @ApiProperty({ type: String, nullable: true }) date: string | null;
  @ApiProperty({ type: String, nullable: true }) reason: string | null;
  @ApiProperty() createdAt: string;
}

export class AdminSubscriptionDetailDto extends AdminSubscriptionSummaryDto {
  @ApiProperty() orderId: string;
  @ApiProperty() balance: number;
  @ApiProperty({ type: [EntitlementEntryDto] }) ledger: EntitlementEntryDto[];
  @ApiProperty({ type: [CalendarDayDto] }) days: CalendarDayDto[];
  @ApiProperty({ type: [AdminChangeRequestDto] }) changeRequests: AdminChangeRequestDto[];
}

export class AdminSubscriptionPageDto {
  @ApiProperty({ type: [AdminSubscriptionSummaryDto] }) items: AdminSubscriptionSummaryDto[];
  @ApiProperty() total: number;
}

export class CutoffPolicyDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: CUTOFF_OPERATIONS }) operation: string;
  @ApiProperty({ enum: DELIVERY_MODES, nullable: true, type: String }) deliveryMode: string | null;
  @ApiProperty() leadDays: number;
  @ApiProperty() localMinute: number;
  @ApiProperty() effectiveFrom: string;
  @ApiProperty() isCurrent: boolean;
}

export class CreateCutoffPolicyDto {
  @IsIn(CUTOFF_OPERATIONS)
  @ApiProperty({ enum: CUTOFF_OPERATIONS })
  operation: (typeof CUTOFF_OPERATIONS)[number];
  @IsOptional()
  @IsIn(OFFERED_DELIVERY_MODES)
  @ApiPropertyOptional({ enum: OFFERED_DELIVERY_MODES, nullable: true, type: String })
  deliveryMode?: (typeof OFFERED_DELIVERY_MODES)[number] | null;
  @IsInt() @Min(0) @Max(14) @ApiProperty() leadDays: number;
  @IsInt()
  @Min(0)
  @Max(1439)
  @ApiProperty({ description: 'Local minute of day' })
  localMinute: number;
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'ISO instant; default now' })
  effectiveFrom?: string;
}

export class ClosureDto {
  @ApiProperty() id: string;
  @ApiProperty() date: string;
  @ApiProperty() reason: string;
}

export class CreateClosureDto {
  @DateField() date: string;
  @IsString() @MinLength(2) @MaxLength(200) @ApiProperty() reason: string;
}

export class KitchenScheduleDto {
  @ApiProperty({ type: [CutoffPolicyDto] }) policies: CutoffPolicyDto[];
  @ApiProperty({ type: [ClosureDto] }) closures: ClosureDto[];
}
