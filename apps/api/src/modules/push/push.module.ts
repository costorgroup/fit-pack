import { type DynamicModule, Global, Module } from '@nestjs/common';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { DevelopmentPushSender } from './development-push.sender.js';
import { ExpoPushSender } from './expo-push.sender.js';
import { DevPushInboxController, PushController } from './push.controller.js';
import { PushDispatcherService } from './push-dispatcher.service.js';
import { PUSH_SENDER } from './push-sender.js';
import { NotificationCenterService } from './notification-center.service.js';
import { NotificationsController } from './notifications.controller.js';
import { PushService } from './push.service.js';

/** Phone notifications (ADR 021). */
@Global()
@Module({})
export class PushModule {
  static forRoot(config: TAppConfig): DynamicModule {
    return {
      module: PushModule,
      controllers: [
        PushController,
        NotificationsController,
        ...(config.push.devInboxEnabled ? [DevPushInboxController] : []),
      ],
      providers: [
        {
          provide: PUSH_SENDER,
          inject: [APP_CONFIG],
          useFactory: (c: TAppConfig) =>
            c.push.provider === 'expo'
              ? new ExpoPushSender(c.push.expoAccessToken)
              : new DevelopmentPushSender(),
        },
        PushService,
        NotificationCenterService,
        PushDispatcherService,
      ],
      exports: [PushService, PushDispatcherService, PUSH_SENDER, NotificationCenterService],
    };
  }
}
