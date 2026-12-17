import { cleanupStorage } from './storage';
import type { TConsentIntegration } from './types';

/** Enabled adapters for this page, shared across re-mounts (React Strict Mode safe). */
const enabled = new Set<string>();

/**
 * Brings every adapter in line with the effective grants: enable newly granted ones (once),
 * disable and clean up withdrawn ones. Adapters whose category is not granted — including any
 * category the configuration does not know — never run.
 */
export const syncIntegrations = (
  integrations: readonly TConsentIntegration[],
  grants: Readonly<Record<string, boolean>>,
) => {
  let reload = false;
  for (const integration of integrations) {
    const allowed = grants[integration.category] === true;
    if (allowed && !enabled.has(integration.key)) {
      enabled.add(integration.key);
      void Promise.resolve()
        .then(() => integration.enable())
        .catch(() => enabled.delete(integration.key));
    } else if (!allowed) {
      if (enabled.delete(integration.key)) {
        try {
          integration.disable();
        } catch {
          // Cleanup below still runs.
        }
        reload ||= integration.reloadOnRevoke === true;
      }
      // Also removes leftovers from an earlier visit (e.g. a grant that has expired).
      cleanupStorage(integration.cleanup);
    }
  }
  return { reload };
};

/** Test helper: forget what was enabled. */
export const resetIntegrations = () => enabled.clear();
