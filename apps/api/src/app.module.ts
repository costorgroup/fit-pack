import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthGuard } from './common/auth/auth.guard.js';
import { ClockModule } from './common/time/clock.module.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { AppConfigModule } from './config/config.module.js';
import { type TAppConfig } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import { AddressesModule } from './modules/addresses/addresses.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { HouseholdModule } from './modules/household/household.module.js';
import { NutritionModule } from './modules/nutrition/nutrition.module.js';
import { DeliveryModule } from './modules/delivery/delivery.module.js';
import { AnalyticsModule } from './modules/analytics/analytics.module.js';
import { ContentModule } from './modules/content/content.module.js';
import { PrivacyModule } from './modules/privacy/privacy.module.js';
import { SupportModule } from './modules/support/support.module.js';
import { CustomerCityModule } from './modules/customer-city/customer-city.module.js';
import { AnnouncementsModule } from './modules/announcements/announcements.module.js';
import { LegalModule } from './modules/legal/legal.module.js';
import { CookieConsentModule } from './modules/cookie-consent/cookie-consent.module.js';
import { SystemModule } from './modules/system/system.module.js';
import { FiscalModule } from './modules/fiscal/fiscal.module.js';
import { DevMailboxModule } from './modules/dev-mailbox/dev-mailbox.module.js';
import { EmailModule } from './modules/email/email.module.js';
import { GeographyModule } from './modules/geography/geography.module.js';
import { FeaturesModule } from './modules/features/features.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { KitchenModule } from './modules/kitchen/kitchen.module.js';
import { MenusModule } from './modules/menus/menus.module.js';
import { OnboardingModule } from './modules/onboarding/onboarding.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { PricingModule } from './modules/pricing/pricing.module.js';
import { PushModule } from './modules/push/push.module.js';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module.js';
import { ThemeSettingsModule } from './modules/theme-settings/theme-settings.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { RedisModule } from './redis/redis.module.js';

@Module({})
export class AppModule {
  static forRoot(config: TAppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        AppConfigModule.forRoot(config),
        // In-memory per-IP limits; move to Redis storage before running several instances.
        ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 300 }]),
        ClockModule,
        DatabaseModule,
        RedisModule,
        AuditModule,
        LegalModule,
        EmailModule,
        PushModule.forRoot(config),
        AuthModule,
        UsersModule,
        GeographyModule,
        AddressesModule,
        OnboardingModule,
        AdminModule,
        CatalogModule,
        NutritionModule,
        HouseholdModule,
        MenusModule,
        PricingModule,
        SubscriptionsModule,
        FiscalModule,
        AnalyticsModule,
        ContentModule,
        PrivacyModule,
        SupportModule,
        CustomerCityModule,
        AnnouncementsModule,
        CookieConsentModule,
        SystemModule,
        PaymentsModule.forRoot(config),
        KitchenModule,
        DeliveryModule,
        HealthModule,
        FeaturesModule,
        ThemeSettingsModule,
        ...(config.devMailboxEnabled ? [DevMailboxModule] : []),
      ],
      providers: [
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
      ],
    };
  }
}
