import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { MetricsMiddleware, MetricsService } from './metrics.service.js';
import { ReadinessService } from './readiness.service.js';
import { SystemController } from './system.controller.js';

/** Phase 7: metrics for alerting and the production-readiness check (ADR 013). */
@Module({
  controllers: [SystemController],
  providers: [MetricsService, MetricsMiddleware, ReadinessService],
})
export class SystemModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(MetricsMiddleware).forRoutes('*path');
  }
}
