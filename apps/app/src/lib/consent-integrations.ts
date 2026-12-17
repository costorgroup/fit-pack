import type { TConsentIntegration } from '@fitpack/ui-web';

/**
 * Optional integrations of the customer app (ADR 037). Empty: the app uses no analytics,
 * advertising or other optional technology. Add only reviewed, code-defined adapters (see
 * apps/web/src/lib/consent-integrations.ts); nothing loads before its category is granted.
 */
export const CONSENT_INTEGRATIONS: readonly TConsentIntegration[] = [];
