import { type DynamicModule, Module } from '@nestjs/common';
import { APP_CONFIG } from '../../config/config.module.js';
import { type TAppConfig } from '../../config/env.js';
import { PricingModule } from '../pricing/pricing.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { AdminOrdersService } from './admin-orders.service.js';
import { AdminPaymentsController } from './admin-payments.controller.js';
import { CheckoutService } from './checkout.service.js';
import { FinanceController } from './finance.controller.js';
import { ReconciliationService } from './reconciliation.service.js';
import { RefundsService } from './refunds.service.js';
import { DevPaymentsController } from './dev-payments.controller.js';
import { PaymentMethodsService } from './payment-methods.service.js';
import { PaymentsController } from './payments.controller.js';
import { DevelopmentPaymentProvider } from './providers/development.provider.js';
import { PAYMENT_PROVIDER } from './providers/payment-provider.js';
import { WebhooksService } from './webhooks.service.js';

/** Phase 4: checkout, payment provider port, webhooks, orders (ADR 010). */
@Module({})
export class PaymentsModule {
  static forRoot(config: TAppConfig): DynamicModule {
    return {
      module: PaymentsModule,
      imports: [PricingModule, SubscriptionsModule],
      controllers: [
        PaymentsController,
        AdminPaymentsController,
        FinanceController,
        // The development "provider page" exists only outside production.
        ...(config.payments.devPaymentsEnabled ? [DevPaymentsController] : []),
      ],
      providers: [
        {
          provide: PAYMENT_PROVIDER,
          inject: [APP_CONFIG],
          // Only the development adapter exists until a merchant contract is signed (ADR 010).
          useFactory: (c: TAppConfig) =>
            new DevelopmentPaymentProvider(c.payments.webhookSecret, c.webAppUrl),
        },
        PaymentMethodsService,
        CheckoutService,
        WebhooksService,
        AdminOrdersService,
        RefundsService,
        ReconciliationService,
      ],
    };
  }
}
