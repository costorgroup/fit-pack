import { Module } from '@nestjs/common';
import { MenusModule } from '../menus/menus.module.js';
import { CustomerPricingController } from './customer-pricing.controller.js';
import { DeliverySettingsService } from './delivery-settings.service.js';
import { MarginService } from './margin.service.js';
import { PlanOptionsService } from './plan-options.service.js';
import { PriceBooksService } from './price-books.service.js';
import { PricingAdminController } from './pricing-admin.controller.js';
import { PricingAdminService } from './pricing-admin.service.js';
import { QuotesService } from './quotes.service.js';

/** Phase 3: packages, durations, delivery modes/windows, price books, margins, quotes (ADR 008). */
@Module({
  imports: [MenusModule],
  controllers: [PricingAdminController, CustomerPricingController],
  providers: [
    PricingAdminService,
    PriceBooksService,
    MarginService,
    DeliverySettingsService,
    PlanOptionsService,
    QuotesService,
  ],
  exports: [QuotesService, PlanOptionsService],
})
export class PricingModule {}
