import { ApiProperty } from '@nestjs/swagger';

export class ReadinessItemDto {
  @ApiProperty() key: string;
  @ApiProperty() area: string;
  @ApiProperty() title: string;
  @ApiProperty({ enum: ['PASS', 'WARN', 'BLOCKER', 'MANUAL'] }) status:
    | 'PASS'
    | 'WARN'
    | 'BLOCKER'
    | 'MANUAL';
  @ApiProperty() detail: string;
  @ApiProperty({ description: 'Who resolves it' }) owner: string;
}

export class ReadinessDto {
  @ApiProperty() environment: string;
  @ApiProperty() blockers: number;
  @ApiProperty() warnings: number;
  @ApiProperty() checkedAt: string;
  @ApiProperty({ type: [ReadinessItemDto] }) items: ReadinessItemDto[];
}
