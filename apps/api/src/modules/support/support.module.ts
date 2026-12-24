import { Module } from '@nestjs/common';
import {
  AdminSupportController,
  ContactFormController,
  InboundEmailController,
  MySupportController,
} from './support.controller.js';
import { SupportService } from './support.service.js';

/** Support inbox: podrska@ e-mail and app messages, answered from the admin (ADR 032). */
@Module({
  controllers: [
    InboundEmailController,
    ContactFormController,
    AdminSupportController,
    MySupportController,
  ],
  providers: [SupportService],
})
export class SupportModule {}
