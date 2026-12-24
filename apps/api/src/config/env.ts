import { z } from 'zod';

/** Providers that actually exist in this codebase. Real ones are added with their contracts. */
const IMPLEMENTED_PROVIDERS = ['development'] as const;

const provider = (name: string) =>
  z.enum(IMPLEMENTED_PROVIDERS, {
    error: () =>
      `${name}: only "development" is implemented. Add a real adapter before selecting another provider.`,
  });

const csv = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    API_PUBLIC_URL: z.url().default('http://localhost:4000'),
    WEB_APP_PUBLIC_URL: z.url().default('http://localhost:3001'),
    ADMIN_APP_PUBLIC_URL: z.url().default('http://localhost:3002'),
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .optional()
      .transform((value) => (value === undefined ? undefined : value === 'true')),
    EMAIL_FROM: z.string().min(3).default('FitPack <noreply@fitpack.rs>'),
    DEV_MAILBOX_DIR: z.string().default('.local/mail'),
    AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(10_000).default(10),
    EMAIL_DISPATCHER_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'DATABASE_URL must be a PostgreSQL URL'),
    /** PEM CA of a managed database whose certificate Node does not trust (DigitalOcean). */
    DATABASE_CA_CERT: z
      .string()
      .includes('BEGIN CERTIFICATE', { error: 'DATABASE_CA_CERT must be a PEM certificate' })
      .optional(),
    REDIS_URL: z.string().regex(/^rediss?:\/\//, 'REDIS_URL must be a redis:// URL'),
    CORS_ALLOWED_ORIGINS: csv,
    APP_TIMEZONE: z.literal('Europe/Belgrade').default('Europe/Belgrade'),
    DEFAULT_LOCALE: z.literal('sr-Latn-RS').default('sr-Latn-RS'),
    DEFAULT_CURRENCY: z.literal('RSD').default('RSD'),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    EMAIL_PROVIDER: z
      .enum(['development', 'smtp'], {
        error: () =>
          'EMAIL_PROVIDER: "development" or "smtp" (Resend, Amazon SES, Brevo… over SMTP).',
      })
      .default('development'),
    SMTP_HOST: z.string().min(3).optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASSWORD: z.string().min(1).optional(),
    /** Where replies to our e-mails go (e.g. contact@fitpack.rs); the sender stays noreply@. */
    EMAIL_REPLY_TO: z.email().optional(),
    /** Sender of support answers (ADR 032); replies to it come back into the inbox. */
    SUPPORT_EMAIL_FROM: z.string().min(3).default('FitPack podrška <contact@fitpack.rs>'),
    /** Shared secret of the Cloudflare Email Worker; the inbound route is off without it. */
    INBOUND_EMAIL_SECRET: z.string().min(32).optional(),
    PAYMENT_PROVIDER: provider('PAYMENT_PROVIDER').default('development'),
    FISCALIZATION_PROVIDER: provider('FISCALIZATION_PROVIDER').default('development'),
    MAPS_PROVIDER: z
      .enum(['development', 'osrm'], {
        error: () => 'MAPS_PROVIDER: "development" or "osrm" (self-hosted OSRM, see ADR 015).',
      })
      .default('development'),
    OSRM_URL: z.string().url().optional(),
    /** Nominatim-compatible address search (ADR 046); outside development it is off without this. */
    GEOCODER_URL: z.string().url().optional(),
    PUSH_PROVIDER: z
      .enum(['development', 'expo'], {
        error: () => 'PUSH_PROVIDER: "development" or "expo" (Expo push service, see ADR 021).',
      })
      .default('development'),
    /** Optional Expo access token ("enhanced push security"); recommended in production. */
    EXPO_ACCESS_TOKEN: z.string().min(20).optional(),
    PUSH_DISPATCHER_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    OBJECT_STORAGE_PROVIDER: provider('OBJECT_STORAGE_PROVIDER').default('development'),
    PAYMENT_WEBHOOK_SECRET: z
      .string()
      .min(32, 'PAYMENT_WEBHOOK_SECRET must be at least 32 characters')
      .default('local-dev-only-payment-webhook-secret-0123456789'),
    JOBS_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    /** Legal scope whose documents customers must accept (ADR 037). */
    LEGAL_JURISDICTION: z
      .string()
      .regex(/^[A-Z0-9]{1,8}$/, 'LEGAL_JURISDICTION must be 1-8 upper-case letters or digits')
      .default('RS'),
    /** Cookie consent receipts are deleted this many days after the decision expired. */
    CONSENT_RECEIPT_RETENTION_DAYS: z.coerce.number().int().min(30).max(3650).default(1095),
    API_DOCS_ENABLED: z
      .enum(['true', 'false'])
      .optional()
      .transform((value) => (value === undefined ? undefined : value === 'true')),
    /**
     * DEVELOPMENT ONLY: shifts the kitchen/dispatch clock (production timing, routes, cash
     * shifts) to try a future dispatch day. Refused in production.
     */
    /** Staff must use TOTP two-factor sign-in (always required in production). */
    STAFF_MFA_REQUIRED: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    /** Key that encrypts TOTP secrets at rest (≥ 32 characters). */
    MFA_ENCRYPTION_KEY: z.string().min(32).default('local-dev-only-mfa-encryption-key-0123456789'),
    /** Bearer token for /v1/metrics; unset = metrics endpoint disabled. */
    METRICS_TOKEN: z.string().min(24).optional(),
    DEV_CLOCK_OFFSET_MINUTES: z.coerce.number().int().min(-525_600).max(525_600).default(0),
  })
  .superRefine((env, ctx) => {
    if (env.MAPS_PROVIDER === 'osrm' && !env.OSRM_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['OSRM_URL'],
        message: 'OSRM_URL is required when MAPS_PROVIDER=osrm.',
      });
    }
    if (env.EMAIL_PROVIDER === 'smtp') {
      for (const key of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD'] as const) {
        if (!env[key]) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} is required when EMAIL_PROVIDER=smtp.`,
          });
        }
      }
    }
    if (env.NODE_ENV !== 'production') return;
    if (!env.STAFF_MFA_REQUIRED) {
      ctx.addIssue({
        code: 'custom',
        path: ['STAFF_MFA_REQUIRED'],
        message: 'Staff two-factor sign-in must be required in production.',
      });
    }
    if (env.DEV_CLOCK_OFFSET_MINUTES !== 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['DEV_CLOCK_OFFSET_MINUTES'],
        message: 'The development clock offset is not allowed in production.',
      });
    }
    for (const key of [
      'JWT_ACCESS_SECRET',
      'JWT_REFRESH_SECRET',
      'PAYMENT_WEBHOOK_SECRET',
      'MFA_ENCRYPTION_KEY',
    ] as const) {
      if (env[key].includes('local-dev-only')) {
        ctx.addIssue({ code: 'custom', path: [key], message: `${key} uses a development value.` });
      }
    }
    if (env.COOKIE_SECURE === false) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'Session cookies must be Secure in production.',
      });
    }
    if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'Access and refresh secrets must differ.',
      });
    }
    const devProviders = (
      [
        'EMAIL_PROVIDER',
        'PAYMENT_PROVIDER',
        'FISCALIZATION_PROVIDER',
        'MAPS_PROVIDER',
        'PUSH_PROVIDER',
        'OBJECT_STORAGE_PROVIDER',
      ] as const
    ).filter((key) => env[key] === 'development');
    for (const key of devProviders) {
      ctx.addIssue({
        code: 'custom',
        path: [key],
        message: `${key}=development is not allowed in production.`,
      });
    }
  });

export type TAppConfig = {
  nodeEnv: z.infer<typeof envSchema>['NODE_ENV'];
  isProduction: boolean;
  port: number;
  publicUrl: string;
  webAppUrl: string;
  adminAppUrl: string;
  cookieSecure: boolean;
  authRateLimitPerMinute: number;
  devMailboxEnabled: boolean;
  /** Legal documents and cookie consent (ADR 037). */
  legal: { jurisdiction: string; consentReceiptRetentionDays: number };
  email: {
    provider: 'development' | 'smtp';
    from: string;
    replyTo: string | null;
    supportFrom: string;
    inboundSecret: string | null;
    devMailboxDir: string;
    dispatcherEnabled: boolean;
    smtp: { host: string; port: number; user: string; password: string } | null;
  };
  /** Phone notifications (ADR 021); `devInboxEnabled` exposes recorded messages outside production. */
  push: {
    provider: 'development' | 'expo';
    expoAccessToken: string | null;
    dispatcherEnabled: boolean;
    devInboxEnabled: boolean;
  };
  databaseUrl: string;
  databaseCaCert: string | null;
  redisUrl: string;
  corsAllowedOrigins: string[];
  timezone: 'Europe/Belgrade';
  locale: 'sr-Latn-RS';
  currency: 'RSD';
  jwt: { accessSecret: string; refreshSecret: string };
  providers: {
    email: 'development' | 'smtp';
    payment: 'development';
    fiscalization: 'development';
    maps: 'development' | 'osrm';
    objectStorage: 'development';
  };
  apiDocsEnabled: boolean;
  /** Base URL of the operator's OSRM server (MAPS_PROVIDER=osrm). */
  osrmUrl: string | null;
  /** Address search server; null turns the search off. */
  geocoderUrl: string | null;
  payments: { webhookSecret: string; devPaymentsEnabled: boolean };
  /** Development-only shift of the operations clock (0 in production). */
  devClockOffsetMinutes: number;
  security: { staffMfaRequired: boolean; mfaEncryptionKey: string };
  metricsToken: string | null;
  /** In-process scheduled jobs (cutoff locks, order expiry); off in tests. */
  jobsEnabled: boolean;
};

export class ConfigValidationError extends Error {
  constructor(readonly issues: string[]) {
    super(`Invalid environment configuration:\n  - ${issues.join('\n  - ')}`);
    this.name = 'ConfigValidationError';
  }
}

/** Validates the process environment once at startup; fails fast with every problem listed. */
export const loadConfig = (env: NodeJS.ProcessEnv = process.env): TAppConfig => {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    throw new ConfigValidationError(
      result.error.issues.map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`),
    );
  }
  const e = result.data;
  return {
    nodeEnv: e.NODE_ENV,
    isProduction: e.NODE_ENV === 'production',
    port: e.API_PORT,
    publicUrl: e.API_PUBLIC_URL,
    webAppUrl: e.WEB_APP_PUBLIC_URL.replace(/\/+$/, ''),
    adminAppUrl: e.ADMIN_APP_PUBLIC_URL.replace(/\/+$/, ''),
    cookieSecure: e.COOKIE_SECURE ?? e.NODE_ENV === 'production',
    authRateLimitPerMinute: e.AUTH_RATE_LIMIT_PER_MINUTE,
    devMailboxEnabled: e.NODE_ENV !== 'production' && e.EMAIL_PROVIDER === 'development',
    email: {
      provider: e.EMAIL_PROVIDER,
      from: e.EMAIL_FROM,
      replyTo: e.EMAIL_REPLY_TO ?? null,
      supportFrom: e.SUPPORT_EMAIL_FROM,
      inboundSecret: e.INBOUND_EMAIL_SECRET ?? null,
      devMailboxDir: e.DEV_MAILBOX_DIR,
      dispatcherEnabled: e.EMAIL_DISPATCHER_ENABLED,
      smtp:
        e.EMAIL_PROVIDER === 'smtp'
          ? {
              host: e.SMTP_HOST!,
              port: e.SMTP_PORT,
              user: e.SMTP_USER!,
              password: e.SMTP_PASSWORD!,
            }
          : null,
    },
    push: {
      provider: e.PUSH_PROVIDER,
      expoAccessToken: e.EXPO_ACCESS_TOKEN ?? null,
      dispatcherEnabled: e.PUSH_DISPATCHER_ENABLED,
      devInboxEnabled: e.NODE_ENV !== 'production' && e.PUSH_PROVIDER === 'development',
    },
    databaseUrl: e.DATABASE_URL,
    databaseCaCert: e.DATABASE_CA_CERT ?? null,
    redisUrl: e.REDIS_URL,
    corsAllowedOrigins: e.CORS_ALLOWED_ORIGINS,
    timezone: e.APP_TIMEZONE,
    locale: e.DEFAULT_LOCALE,
    currency: e.DEFAULT_CURRENCY,
    jwt: { accessSecret: e.JWT_ACCESS_SECRET, refreshSecret: e.JWT_REFRESH_SECRET },
    providers: {
      email: e.EMAIL_PROVIDER,
      payment: e.PAYMENT_PROVIDER,
      fiscalization: e.FISCALIZATION_PROVIDER,
      maps: e.MAPS_PROVIDER,
      objectStorage: e.OBJECT_STORAGE_PROVIDER,
    },
    apiDocsEnabled: e.API_DOCS_ENABLED ?? e.NODE_ENV !== 'production',
    osrmUrl: e.OSRM_URL ?? null,
    geocoderUrl:
      e.GEOCODER_URL ??
      (e.NODE_ENV === 'development' ? 'https://nominatim.openstreetmap.org' : null),
    payments: {
      webhookSecret: e.PAYMENT_WEBHOOK_SECRET,
      devPaymentsEnabled: e.NODE_ENV !== 'production' && e.PAYMENT_PROVIDER === 'development',
    },
    jobsEnabled: e.JOBS_ENABLED,
    devClockOffsetMinutes: e.NODE_ENV === 'production' ? 0 : e.DEV_CLOCK_OFFSET_MINUTES,
    security: { staffMfaRequired: e.STAFF_MFA_REQUIRED, mfaEncryptionKey: e.MFA_ENCRYPTION_KEY },
    metricsToken: e.METRICS_TOKEN ?? null,
    legal: {
      jurisdiction: e.LEGAL_JURISDICTION,
      consentReceiptRetentionDays: e.CONSENT_RECEIPT_RETENTION_DAYS,
    },
  };
};
