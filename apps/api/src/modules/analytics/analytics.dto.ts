import { ApiProperty } from '@nestjs/swagger';

export class MetricDto {
  @ApiProperty() key: string;
  @ApiProperty() label: string;
  @ApiProperty({ enum: ['money', 'count', 'percent'] }) unit: 'money' | 'count' | 'percent';
  @ApiProperty({ description: 'Decimal string' }) value: string;
  @ApiProperty({ type: String, nullable: true, description: 'Same metric, previous period' })
  previous: string | null;
  @ApiProperty({ type: String, nullable: true }) note: string | null;
}

export class MetricGroupDto {
  @ApiProperty() key: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: [MetricDto] }) metrics: MetricDto[];
}

export class DailyPointDto {
  @ApiProperty() date: string;
  @ApiProperty() sales: string;
  @ApiProperty() mealsEaten: number;
  @ApiProperty() boxesDelivered: number;
  @ApiProperty() materialCost: string;
}

export class AnalyticsSummaryDto {
  @ApiProperty() kitchenId: string;
  @ApiProperty() from: string;
  @ApiProperty() to: string;
  @ApiProperty() previousFrom: string;
  @ApiProperty() previousTo: string;
  @ApiProperty({ type: [MetricGroupDto] }) groups: MetricGroupDto[];
  @ApiProperty({ type: [DailyPointDto] }) daily: DailyPointDto[];
}

export class AlertDto {
  @ApiProperty() key: string;
  @ApiProperty({ enum: ['danger', 'warning', 'info'] }) tone: 'danger' | 'warning' | 'info';
  @ApiProperty() title: string;
  @ApiProperty() count: number;
  @ApiProperty() href: string;
}
