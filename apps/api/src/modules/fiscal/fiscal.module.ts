import {
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { FiscalController } from './fiscal.controller.js';
import { DevelopmentFiscalProvider, FISCAL_PROVIDER } from './fiscal-provider.js';
import { FiscalService } from './fiscal.service.js';

/** Issues due fiscal documents every minute (JOBS_ENABLED); idempotent and SKIP LOCKED. */
@Injectable()
export class FiscalJobs implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private readonly logger = new Logger('FiscalJobs');

  constructor(
    private readonly fiscal: FiscalService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  onModuleInit() {
    if (!this.config.jobsEnabled) return;
    this.timer = setInterval(() => void this.tick(), 60_000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.fiscal.processDue();
    } catch (error) {
      this.logger.error('Fiscal job failed', error instanceof Error ? error.stack : error);
    } finally {
      this.running = false;
    }
  }
}

/** Phase 7: fiscal receipts queue and provider port (ADR 013). Global: many modules enqueue. */
@Global()
@Module({
  controllers: [FiscalController],
  providers: [
    // Only the development adapter exists until an ESIR provider is contracted.
    { provide: FISCAL_PROVIDER, useClass: DevelopmentFiscalProvider },
    FiscalService,
    FiscalJobs,
  ],
  exports: [FiscalService],
})
export class FiscalModule {}
