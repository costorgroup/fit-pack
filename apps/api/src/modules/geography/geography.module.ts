import { Module } from '@nestjs/common';
import { AdminGeographyController } from './admin-geography.controller.js';
import { AdminGeographyService } from './admin-geography.service.js';
import { AddressSearchService } from './address-search.service.js';
import { PublicGeographyController } from './public-geography.controller.js';
import { ServiceabilityService } from './serviceability.service.js';

@Module({
  controllers: [PublicGeographyController, AdminGeographyController],
  providers: [ServiceabilityService, AdminGeographyService, AddressSearchService],
  exports: [ServiceabilityService],
})
export class GeographyModule {}
