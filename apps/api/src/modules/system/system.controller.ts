import { timingSafeEqual } from 'node:crypto';
import { Controller, Get, HttpStatus, Inject, Req, Res } from '@nestjs/common';
import { ApiExcludeEndpoint, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public, RequirePermissions } from '../../common/auth/auth.decorators.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { MetricsService } from './metrics.service.js';
import { ReadinessService } from './readiness.service.js';
import { ReadinessDto } from './system.dto.js';

@ApiTags('system')
@Controller()
export class SystemController {
  constructor(
    private readonly metrics: MetricsService,
    private readonly readiness: ReadinessService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  /** Prometheus scrape endpoint; disabled unless METRICS_TOKEN is set; bearer token required. */
  @Get('metrics')
  @Public()
  @ApiExcludeEndpoint()
  async scrape(@Req() req: Request, @Res() res: Response) {
    const token = this.config.metricsToken;
    if (!token) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const given = Buffer.from(req.header('authorization')?.replace(/^Bearer /, '') ?? '');
    const expected = Buffer.from(token);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new AppException('AUTH_REQUIRED', HttpStatus.UNAUTHORIZED);
    }
    res.setHeader('Content-Type', 'text/plain; version=0.0.4');
    res.send(await this.metrics.render());
  }

  @Get('admin/system/readiness')
  @RequirePermissions('staff.manage')
  @ApiOperation({ operationId: 'getReadiness' })
  @ApiOkResponse({ type: ReadinessDto })
  check() {
    return this.readiness.check();
  }
}
