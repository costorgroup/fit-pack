import { Module } from '@nestjs/common';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { AdminGeographyController } from './admin-geography.controller.js';
import { AdminGeographyService } from './admin-geography.service.js';
import { ADDRESS_SEARCH, AddressSearchService } from './address-search.service.js';
import { NominatimGeocoder } from './geocoder.js';
import { PublicGeographyController } from './public-geography.controller.js';
import { ServiceabilityService } from './serviceability.service.js';

@Module({
  controllers: [PublicGeographyController, AdminGeographyController],
  providers: [
    ServiceabilityService,
    AdminGeographyService,
    AddressSearchService,
    {
      provide: ADDRESS_SEARCH,
      inject: [APP_CONFIG],
      useFactory: (config: TAppConfig) =>
        config.geocoderUrl ? new NominatimGeocoder(config.geocoderUrl) : null,
    },
  ],
  exports: [ServiceabilityService],
})
export class GeographyModule {}
