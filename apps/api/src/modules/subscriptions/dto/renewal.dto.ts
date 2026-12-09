import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class RenewalOptionDto {
  @ApiProperty() durationId: string;
  @ApiProperty({ example: '7 dana' }) label: string;
  @ApiProperty({ description: 'Days with meals (5 or 7 a week)' }) mealDays: number;
  @ApiProperty({
    description: 'Price list amount now (zone surcharge and promo come in the quote)',
  })
  grossAmount: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'What the customer paid for this plan last time (same plan only)',
  })
  previousAmount: string | null;
  @ApiProperty({ description: 'The plan the customer has now' }) current: boolean;
}

export class RenewedByDto {
  @ApiProperty() orderId: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty() status: string;
}

/** Renewal of a subscription (ADR 030). */
export class RenewalDto {
  @ApiProperty() subscriptionId: string;
  @ApiProperty() packageName: string;
  @ApiProperty({ description: 'The subscription is the one-day trial' }) trial: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'Last day with meals' })
  lastDate: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'First day of the next period when renewed in time',
  })
  nextStartDate: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Order by this instant for no pause (null: a pause can no longer be avoided)',
  })
  orderBy: string | null;
  @ApiProperty({ type: RenewedByDto, nullable: true }) renewedBy: RenewedByDto | null;
  @ApiProperty() canRenew: boolean;
  @ApiProperty({ type: String, nullable: true }) reason: string | null;
  @ApiProperty({ type: [RenewalOptionDto] }) options: RenewalOptionDto[];
}

export class RenewDto {
  @IsUUID() @ApiProperty() durationId: string;
}

/** Shown on the customer's home when a plan is about to end and is not renewed yet. */
export class RenewalBannerDto {
  @ApiProperty() subscriptionId: string;
  @ApiProperty() trial: boolean;
  @ApiProperty({ type: String, nullable: true }) lastDate: string | null;
  @ApiProperty({ type: String, nullable: true }) orderBy: string | null;
}
