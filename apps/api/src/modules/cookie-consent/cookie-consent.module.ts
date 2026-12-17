import { Module } from '@nestjs/common';
import {
  AdminCookieConsentController,
  PublicCookieConsentController,
} from './cookie-consent.controller.js';
import { CookieConsentService } from './cookie-consent.service.js';

/** Cookie categories, registry, published revisions and consent receipts (ADR 037). */
@Module({
  controllers: [PublicCookieConsentController, AdminCookieConsentController],
  providers: [CookieConsentService],
  exports: [CookieConsentService],
})
export class CookieConsentModule {}
