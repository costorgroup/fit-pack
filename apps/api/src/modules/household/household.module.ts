import { Module } from '@nestjs/common';
import { HouseholdClaimController, HouseholdController } from './household.controller.js';
import { HouseholdService } from './household.service.js';

/** Household members managed by one customer (ADR 019), copying and takeover (ADR 020). */
@Module({
  controllers: [HouseholdController, HouseholdClaimController],
  providers: [HouseholdService],
})
export class HouseholdModule {}
