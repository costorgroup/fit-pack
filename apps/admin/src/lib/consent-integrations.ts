import type { TConsentIntegration } from '@fitpack/ui-web';

/**
 * Optional integrations of the admin console (ADR 037). Empty: admin uses no analytics or
 * other optional technology. Staff consent is asked like anyone else's if one is ever added.
 */
export const CONSENT_INTEGRATIONS: readonly TConsentIntegration[] = [];
