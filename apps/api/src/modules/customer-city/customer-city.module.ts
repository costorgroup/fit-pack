import { Module } from '@nestjs/common';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { AdminCityController, MyCityController } from './customer-city.controller.js';
import { CustomerCityService } from './customer-city.service.js';

/** The customer's city and city changes (ADR 034). */
@Module({
  imports: [SubscriptionsModule],
  controllers: [MyCityController, AdminCityController],
  providers: [CustomerCityService],
  exports: [CustomerCityService],
})
export class CustomerCityModule {}
