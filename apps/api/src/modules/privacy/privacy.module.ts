import { Global, Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service.js';
import { AdminPrivacyController, MyPrivacyController } from './privacy.controller.js';
import { PrivacyService } from './privacy.service.js';

/** Phase 7: data export, deletion (anonymisation), preferences and notifications (ADR 013). */
@Global()
@Module({
  controllers: [MyPrivacyController, AdminPrivacyController],
  providers: [PrivacyService, NotificationsService],
  exports: [NotificationsService],
})
export class PrivacyModule {}
