import { Module } from '@nestjs/common';
import { KitchenModule } from '../kitchen/kitchen.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { CustomerDeliveriesController } from './customer-deliveries.controller.js';
import { CustomerDeliveriesService } from './customer-deliveries.service.js';
import { DeliveryController } from './delivery.controller.js';
import { DispatchService } from './dispatch.service.js';
import { DriverController } from './driver.controller.js';
import { DriverService } from './driver.service.js';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { DevelopmentMapProvider, MAP_PROVIDER } from './map/map-provider.js';
import { FallbackMapProvider, OsrmMapProvider } from './map/osrm-map-provider.js';
import { ReportsService } from './reports.service.js';
import { RouteEtaJob } from './route-eta.job.js';
import { RoutesService } from './routes.service.js';
import { SettlementService } from './settlement.service.js';

/**
 * Phase 6: shipments, routes, driver workflow, cash on delivery and reports (ADR 012);
 * Phase 8: window-aware routing, live ETAs and the OSRM adapter (ADR 015).
 */
@Module({
  imports: [KitchenModule, SubscriptionsModule],
  controllers: [DeliveryController, DriverController, CustomerDeliveriesController],
  providers: [
    {
      provide: MAP_PROVIDER,
      inject: [APP_CONFIG],
      useFactory: (config: TAppConfig) =>
        config.providers.maps === 'osrm' && config.osrmUrl
          ? new FallbackMapProvider(new OsrmMapProvider(config.osrmUrl))
          : new DevelopmentMapProvider(),
    },
    DispatchService,
    RoutesService,
    RouteEtaJob,
    DriverService,
    SettlementService,
    ReportsService,
    CustomerDeliveriesService,
  ],
  exports: [DispatchService],
})
export class DeliveryModule {}
