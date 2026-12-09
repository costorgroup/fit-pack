import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { RequirePermissions, StaffOnly } from '../../common/auth/auth.decorators.js';
import { AlertDto, AnalyticsSummaryDto } from './analytics.dto.js';
import { AnalyticsService } from './analytics.service.js';

@ApiTags('admin-analytics')
@Controller('admin')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('kitchens/:id/analytics')
  @RequirePermissions('analytics.read')
  @ApiOperation({ operationId: 'getAnalyticsSummary' })
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  @ApiOkResponse({ type: AnalyticsSummaryDto })
  summary(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.analytics.summary(id, from ?? '', to ?? '');
  }

  /** Every staff member sees the alert counts; links lead to screens their role allows. */
  @Get('alerts')
  @StaffOnly()
  @ApiOperation({ operationId: 'listAlerts' })
  @ApiOkResponse({ type: [AlertDto] })
  alerts() {
    return this.analytics.alerts();
  }
}
