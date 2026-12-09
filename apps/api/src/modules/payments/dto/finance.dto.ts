import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { DecimalField, MONEY } from '../../catalog/dto/common.js';

export const REFUND_METHODS = ['ORIGINAL_PAYMENT', 'CASH', 'CREDIT'] as const;

export class CreateRefundDto {
  @DecimalField(MONEY, '1500.00', 'Gross RSD to return') amount: string;
  @IsIn(REFUND_METHODS)
  @ApiProperty({ enum: REFUND_METHODS })
  method: (typeof REFUND_METHODS)[number];
  @IsString() @MinLength(3) @MaxLength(500) @ApiProperty() reason: string;
}

export class RefundDto {
  @ApiProperty() id: string;
  @ApiProperty() method: string;
  @ApiProperty() amount: string;
  @ApiProperty() status: string;
  @ApiProperty() reason: string;
  @ApiProperty({ type: String, nullable: true }) providerReference: string | null;
  @ApiProperty({ type: String, nullable: true }) failureReason: string | null;
  @ApiProperty() createdAt: string;
  @ApiProperty({ type: String, nullable: true }) completedAt: string | null;
}

export class CreditEntryDto {
  @ApiProperty() amount: string;
  @ApiProperty() reason: string;
  @ApiProperty() createdAt: string;
}

export class CustomerCreditDto {
  @ApiProperty() balance: string;
  @ApiProperty({ type: [CreditEntryDto] }) entries: CreditEntryDto[];
}

export class ReconciliationIssueDto {
  @ApiProperty({ description: 'Machine kind, e.g. FISCAL_MISSING' }) kind: string;
  @ApiProperty({ enum: ['BLOCKER', 'WARNING', 'INFO'] }) severity: 'BLOCKER' | 'WARNING' | 'INFO';
  @ApiProperty() message: string;
  @ApiProperty({ type: String, nullable: true }) orderNumber: string | null;
  @ApiProperty({ type: String, nullable: true }) amount: string | null;
}

export class MethodTotalDto {
  @ApiProperty() method: string;
  @ApiProperty() received: string;
  @ApiProperty() returned: string;
}

export class ReconciliationDto {
  @ApiProperty() from: string;
  @ApiProperty() to: string;
  @ApiProperty() captured: string;
  @ApiProperty() codCollected: string;
  @ApiProperty() refunded: string;
  @ApiProperty() credited: string;
  @ApiProperty({ description: 'Received − refunded (credit is not cash out)' }) netReceived: string;
  @ApiProperty() codReconciled: string;
  @ApiProperty() codDiscrepancy: string;
  @ApiProperty() fiscalIssued: number;
  @ApiProperty({ type: [MethodTotalDto] }) byMethod: MethodTotalDto[];
  @ApiProperty({ type: [ReconciliationIssueDto] }) issues: ReconciliationIssueDto[];
}
