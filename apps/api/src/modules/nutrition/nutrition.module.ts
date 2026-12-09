import { Module } from '@nestjs/common';
import { PricingModule } from '../pricing/pricing.module.js';
import { NutritionController } from './nutrition.controller.js';
import { NutritionService } from './nutrition.service.js';

/** Body data, estimated daily targets, weight history and package fit (ADR 018). */
@Module({
  imports: [PricingModule],
  controllers: [NutritionController],
  providers: [NutritionService],
})
export class NutritionModule {}
