import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const DEPENDENCY_STATUSES = ['up', 'down'] as const;
export const OVERALL_STATUSES = ['ok', 'degraded', 'down'] as const;

export class DependencyHealthDto {
  @ApiProperty({ enum: DEPENDENCY_STATUSES, enumName: 'DependencyStatus' })
  status: (typeof DEPENDENCY_STATUSES)[number];

  @ApiProperty({ description: 'Round-trip time of the probe in milliseconds.' })
  latencyMs: number;

  @ApiPropertyOptional({ description: 'Present only when the dependency is down.' })
  error?: string;
}

export class HealthChecksDto {
  @ApiProperty({ type: DependencyHealthDto })
  database: DependencyHealthDto;

  @ApiProperty({ type: DependencyHealthDto })
  redis: DependencyHealthDto;
}

export class HealthDto {
  @ApiProperty({
    enum: OVERALL_STATUSES,
    enumName: 'HealthStatus',
    description: '`degraded` = API serves requests but a non-critical dependency (Redis) is down.',
  })
  status: (typeof OVERALL_STATUSES)[number];

  @ApiProperty({ type: HealthChecksDto })
  checks: HealthChecksDto;

  @ApiProperty({ example: '2026-11-25T10:00:00.000Z' })
  time: string;
}
