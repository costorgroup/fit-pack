import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsBoolean,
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
import { MONEY, OptionalDecimalField } from '../../catalog/dto/common.js';

export const PAYMENT_METHODS = ['CARD', 'IPS', 'COD', 'BANK_TRANSFER'] as const;
export type TPaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_METHOD_ENUM = Object.fromEntries(PAYMENT_METHODS.map((m) => [m, m]));
export const ORDER_STATUSES = ['PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'EXPIRED'] as const;
export const ORDER_PAYMENT_STATUSES = [
  'UNPAID',
  'PENDING',
  'PAID',
  'FAILED',
  'COD_PENDING',
  'COD_COLLECTED',
  'REFUNDED',
] as const;

export class PaymentMethodOptionDto {
  @ApiProperty({ enum: PAYMENT_METHODS }) method: string;
  @ApiProperty() label: string;
  @ApiProperty() description: string;
  @ApiProperty() eligible: boolean;
  @ApiProperty({ type: String, nullable: true }) reason: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Online provider label' })
  providerLabel: string | null;
}

export class CreateCheckoutDto {
  @IsUUID() @ApiProperty() quoteId: string;
  @IsIn(PAYMENT_METHODS) @ApiProperty({ enum: PAYMENT_METHODS }) paymentMethod: TPaymentMethod;
  @IsBoolean()
  @Equals(true, { message: 'Potrebno je prihvatiti uslove prodaje.' })
  @ApiProperty({ description: 'Terms of sale accepted (must be true)' })
  acceptTerms: boolean;
  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ description: 'Required for cash on delivery' })
  acceptCashOnDelivery?: boolean;
}

export class OrderLineDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty() amount: string;
}

export class PaymentAttemptDto {
  @ApiProperty() id: string;
  @ApiProperty() method: string;
  @ApiProperty() status: string;
  @ApiProperty() amount: string;
  @ApiProperty() createdAt: string;
  @ApiProperty({ type: String, nullable: true }) paidAt: string | null;
  @ApiProperty({ type: String, nullable: true }) failureReason: string | null;
}

export class OrderDto {
  @ApiProperty() id: string;
  @ApiProperty() number: string;
  @ApiProperty({ enum: ORDER_STATUSES }) status: string;
  @ApiProperty({ enum: ORDER_PAYMENT_STATUSES }) paymentStatus: string;
  @ApiProperty({ enum: PAYMENT_METHODS }) paymentMethod: string;
  @ApiProperty() currency: string;
  @ApiProperty() totalAmount: string;
  @ApiProperty() netAmount: string;
  @ApiProperty() vatAmount: string;
  @ApiProperty() vatRatePercent: string;
  @ApiProperty({ type: [OrderLineDto] }) lines: OrderLineDto[];
  @ApiProperty() packageName: string;
  @ApiProperty() createdAt: string;
  @ApiProperty({ type: String, nullable: true }) confirmedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) expiresAt: string | null;
  @ApiProperty({ type: String, nullable: true }) subscriptionId: string | null;
  @ApiProperty({ type: [PaymentAttemptDto] }) payments: PaymentAttemptDto[];
}

export class PaymentRedirectDto {
  @ApiProperty() intentId: string;
  @ApiProperty() status: string;
  @ApiProperty() redirectUrl: string;
  @ApiProperty() providerLabel: string;
}

export class CheckoutDto {
  @ApiProperty({ type: OrderDto }) order: OrderDto;
  @ApiProperty({ type: PaymentRedirectDto, nullable: true }) payment: PaymentRedirectDto | null;
}

export class GroupCheckoutItemDto {
  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Household member; omit for the signed-in customer',
  })
  personId?: string | null;
  @IsUUID() @ApiProperty() quoteId: string;
}

export class CreateGroupCheckoutDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => GroupCheckoutItemDto)
  @ApiProperty({ type: [GroupCheckoutItemDto] })
  items: GroupCheckoutItemDto[];
  @IsIn(PAYMENT_METHODS) @ApiProperty({ enum: PAYMENT_METHODS }) paymentMethod: TPaymentMethod;
  @IsBoolean()
  @Equals(true, { message: 'Potrebno je prihvatiti uslove prodaje.' })
  @ApiProperty()
  acceptTerms: boolean;
  @IsOptional() @IsBoolean() @ApiPropertyOptional() acceptCashOnDelivery?: boolean;
}

export class GroupPaymentDto {
  @ApiProperty() groupId: string;
  @ApiProperty() number: string;
  @ApiProperty() amount: string;
  @ApiProperty() status: string;
  @ApiProperty({ type: String, nullable: true }) redirectUrl: string | null;
  @ApiProperty() providerLabel: string;
}

export class GroupCheckoutDto {
  @ApiProperty({ type: [OrderDto] }) orders: OrderDto[];
  @ApiProperty({ type: GroupPaymentDto, nullable: true }) payment: GroupPaymentDto | null;
}

export class WebhookAckDto {
  @ApiProperty() received: boolean;
  @ApiProperty() result: string;
}

export class DevPaymentDto {
  @ApiProperty() intentId: string;
  @ApiProperty({ description: 'First order (a group lists its number instead)' })
  orderId: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty() amount: string;
  @ApiProperty() method: string;
  @ApiProperty() status: string;
  @ApiProperty() providerLabel: string;
}

export class DevPaymentOutcomeDto {
  @IsIn(['SUCCESS', 'FAILURE']) @ApiProperty({ enum: ['SUCCESS', 'FAILURE'] }) outcome:
    | 'SUCCESS'
    | 'FAILURE';
}

// ── Admin ────────────────────────────────────────────────────────────────────

export class PaymentMethodConfigDto {
  @ApiProperty({ enum: PAYMENT_METHODS }) method: string;
  @ApiProperty() isEnabled: boolean;
  @ApiProperty() displayOrder: number;
  @ApiProperty() label: string;
  @ApiProperty() description: string;
  @ApiProperty() provider: string;
  @ApiProperty({ type: [String] }) cityIds: string[];
  @ApiProperty({ type: Number, nullable: true }) maxConsumptionDays: number | null;
  @ApiProperty({ type: String, nullable: true }) maxAmount: string | null;
  @ApiProperty() implemented: boolean;
}

export class UpdatePaymentMethodDto {
  @IsBoolean() @ApiProperty() isEnabled: boolean;
  @IsInt() @Min(0) @Max(1000) @ApiProperty() displayOrder: number;
  @IsString() @MinLength(2) @MaxLength(80) @ApiProperty() label: string;
  @IsString() @MaxLength(500) @ApiProperty() description: string;
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('4', { each: true })
  @ApiProperty({ type: [String] })
  cityIds: string[];
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  @ApiPropertyOptional({ type: Number, nullable: true })
  maxConsumptionDays?: number | null;
  @OptionalDecimalField(MONEY, '15000.00') maxAmount?: string | null;
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  @ApiProperty({ description: 'Audit reason' })
  reason: string;
}

export class OrderEventDto {
  @ApiProperty() type: string;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  data: Record<string, unknown> | null;
  @ApiProperty() createdAt: string;
}

export class LedgerEntryDto {
  @ApiProperty() type: string;
  @ApiProperty() amount: string;
  @ApiProperty({ type: String, nullable: true }) note: string | null;
  @ApiProperty() createdAt: string;
}

export class AdminOrderSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty() number: string;
  @ApiProperty() customerEmail: string;
  @ApiProperty() status: string;
  @ApiProperty() paymentStatus: string;
  @ApiProperty() paymentMethod: string;
  @ApiProperty() totalAmount: string;
  @ApiProperty() packageName: string;
  @ApiProperty() createdAt: string;
}

export class AdminOrderDetailDto extends OrderDto {
  @ApiProperty() customerEmail: string;
  @ApiProperty({ type: [OrderEventDto] }) events: OrderEventDto[];
  @ApiProperty({ type: [LedgerEntryDto] }) ledger: LedgerEntryDto[];
  @ApiProperty({ type: Object, nullable: true }) address: Record<string, unknown> | null;
}

export class AdminOrderPageDto {
  @ApiProperty({ type: [AdminOrderSummaryDto] }) items: AdminOrderSummaryDto[];
  @ApiProperty() total: number;
}
