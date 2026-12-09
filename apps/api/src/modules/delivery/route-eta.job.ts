import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { RoutesService } from './routes.service.js';

/**
 * Keeps live ETAs of running routes fresh between driver events (ADR 015): a courier who is
 * slower than estimated pushes the remaining estimates later as time passes. In-process and
 * single-instance safe (row lock per route); off when JOBS_ENABLED=false (tests).
 */
@Injectable()
export class RouteEtaJob implements OnModuleInit, OnModuleDestroy {
  static readonly INTERVAL_MS = 3 * 60_000;
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private readonly logger = new Logger('RouteEta');

  constructor(
    private readonly routes: RoutesService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  onModuleInit() {
    if (!this.config.jobsEnabled) return;
    this.timer = setInterval(() => void this.tick(), RouteEtaJob.INTERVAL_MS);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.routes.refreshRunning();
    } catch (error) {
      this.logger.error('Live ETA refresh failed', error instanceof Error ? error.stack : error);
    } finally {
      this.running = false;
    }
  }
}
