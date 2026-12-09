import { Module } from '@nestjs/common';
import { MenusModule } from '../menus/menus.module.js';
import { PricingModule } from '../pricing/pricing.module.js';
import { ActivationService } from './activation.service.js';
import { AdminSubscriptionsController } from './admin-subscriptions.controller.js';
import { AdminSubscriptionsService } from './admin-subscriptions.service.js';
import { CalendarController } from './calendar.controller.js';
import { CalendarService } from './calendar.service.js';
import { JobsService } from './jobs.service.js';
import { RenewalService } from './renewal.service.js';
import { SafetyReassessmentService } from './safety-reassessment.service.js';
import { ScheduleService } from './schedule.service.js';

/** Phase 4: subscriptions, consumption days, cutoffs, meal selection, change requests (ADR 010). */
@Module({
  imports: [MenusModule, PricingModule],
  controllers: [CalendarController, AdminSubscriptionsController],
  providers: [
    ScheduleService,
    ActivationService,
    CalendarService,
    AdminSubscriptionsService,
    JobsService,
    SafetyReassessmentService,
    RenewalService,
  ],
  exports: [
    ActivationService,
    ScheduleService,
    SafetyReassessmentService,
    JobsService,
    RenewalService,
  ],
})
export class SubscriptionsModule {}
