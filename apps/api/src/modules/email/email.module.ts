import { Global, Module } from '@nestjs/common';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { DevelopmentEmailSender } from './development-email.sender.js';
import { EmailDispatcherService } from './email-dispatcher.service.js';
import { EMAIL_SENDER } from './email-sender.js';
import { EmailOutboxService } from './email-outbox.service.js';
import { SmtpEmailSender } from './smtp-email.sender.js';
import { UnsubscribeController } from './unsubscribe.controller.js';

@Global()
@Module({
  controllers: [UnsubscribeController],
  providers: [
    {
      provide: EMAIL_SENDER,
      inject: [APP_CONFIG],
      // `smtp` delivers for real (ADR 031); `development` writes to the dev mailbox.
      useFactory: (config: TAppConfig) =>
        config.email.smtp
          ? new SmtpEmailSender(config.email.smtp)
          : new DevelopmentEmailSender(config.email.devMailboxDir),
    },
    EmailOutboxService,
    EmailDispatcherService,
  ],
  exports: [EmailOutboxService, EmailDispatcherService, EMAIL_SENDER],
})
export class EmailModule {}
