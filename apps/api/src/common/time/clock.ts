import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';

/**
 * Current time for operations rules (production timing, dispatch day, cash shifts). Injected
 * so integration tests can run a dispatch day at its real time of day; in development
 * `DEV_CLOCK_OFFSET_MINUTES` can shift it to try a future dispatch day (never in production).
 */
@Injectable()
export class Clock {
  private readonly offsetMs: number;

  constructor(@Optional() @Inject(APP_CONFIG) config?: TAppConfig) {
    this.offsetMs = (config?.devClockOffsetMinutes ?? 0) * 60_000;
    if (this.offsetMs !== 0) {
      new Logger('Clock').warn(
        `DEVELOPMENT clock offset active: operations run ${config!.devClockOffsetMinutes} minutes ahead.`,
      );
    }
  }

  now = (): Date => new Date(Date.now() + this.offsetMs);
}
