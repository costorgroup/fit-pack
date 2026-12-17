import { Global, Module } from '@nestjs/common';
import { LegalAdminService } from './legal-admin.service.js';
import {
  AdminLegalController,
  MyLegalController,
  PublicLegalController,
} from './legal.controller.js';
import { LegalService } from './legal.service.js';

/** Terms, privacy and cookie policies, acceptance records and the sign-in gate (ADR 037). */
/** Global: the auth guard and registration check customers against documents in force. */
@Global()
@Module({
  controllers: [PublicLegalController, MyLegalController, AdminLegalController],
  providers: [LegalService, LegalAdminService],
  exports: [LegalService],
})
export class LegalModule {}
