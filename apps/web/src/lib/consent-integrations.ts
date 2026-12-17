import type { TConsentIntegration } from '@fitpack/ui-web';

/**
 * Optional integrations of the website (ADR 037). Empty: the website uses no analytics,
 * advertising or other optional technology. To add one, write a reviewed adapter here
 * (`key` = the registry entry's integration key, `category`, idempotent `enable`, `disable`,
 * `cleanup`), add the key to KNOWN_INTEGRATION_KEYS in the API, document it in the admin
 * registry and publish a revision. Nothing loads before its category is granted.
 */
export const CONSENT_INTEGRATIONS: readonly TConsentIntegration[] = [];
