import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';
import { APP_CONFIG } from '../config/config.module.js';
import { type TAppConfig } from '../config/env.js';

const ERROR_LOG_INTERVAL_MS = 60_000;

/**
 * Shared Redis connection (BullMQ queues arrive with the first background job).
 * Lazy and non-blocking: the API keeps serving when Redis is down and reports `degraded`.
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private lastErrorLogAt = 0;
  readonly client: Redis;

  constructor(@Inject(APP_CONFIG) config: TAppConfig) {
    this.client = new Redis(config.redisUrl, {
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      connectTimeout: 2_000,
      retryStrategy: (attempt) => Math.min(attempt * 500, 10_000),
    });
    this.client.on('error', (error: Error) => {
      const now = Date.now();
      if (now - this.lastErrorLogAt < ERROR_LOG_INTERVAL_MS) return;
      this.lastErrorLogAt = now;
      const code = (error as NodeJS.ErrnoException).code;
      this.logger.warn(`Redis unavailable: ${code ?? (error.message || error.name)}`);
    });
  }

  async ping(): Promise<void> {
    if (this.client.status === 'wait') await this.client.connect();
    await this.client.ping();
  }

  async onModuleDestroy(): Promise<void> {
    this.client.disconnect();
  }
}
