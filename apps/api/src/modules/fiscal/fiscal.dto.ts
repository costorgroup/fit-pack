import { ApiProperty } from '@nestjs/swagger';

export class FiscalDocumentDto {
  @ApiProperty() id: string;
  @ApiProperty() orderId: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty() type: string;
  @ApiProperty() status: string;
  @ApiProperty() amount: string;
  @ApiProperty() vatRatePercent: string;
  @ApiProperty() paymentMethod: string;
  @ApiProperty() provider: string;
  @ApiProperty() attempts: number;
  @ApiProperty({ type: String, nullable: true }) lastError: string | null;
  @ApiProperty({ type: String, nullable: true }) receiptNumber: string | null;
  @ApiProperty({ type: String, nullable: true }) verificationUrl: string | null;
  @ApiProperty({ type: String, nullable: true }) issuedAt: string | null;
  @ApiProperty() nextAttemptAt: string;
  @ApiProperty() createdAt: string;
}

export class FiscalOverviewDto {
  @ApiProperty() provider: string;
  @ApiProperty() providerLabel: string;
  @ApiProperty() isDevelopment: boolean;
  @ApiProperty() pending: number;
  @ApiProperty() failed: number;
  @ApiProperty() issuedToday: number;
  @ApiProperty({ type: [FiscalDocumentDto] }) documents: FiscalDocumentDto[];
}
